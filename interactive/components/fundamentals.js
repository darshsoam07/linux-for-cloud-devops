(function (root) {
  'use strict';

  var DISTROS = {
    ubuntu: {
      name: 'Ubuntu Server / Debian',
      pkg: 'apt (apt update && apt install <pkg>) / dpkg (.deb)',
      libc: 'glibc',
      sh: '/bin/sh -> dash; interactive bash',
      net: 'Netplan (/etc/netplan/*.yaml) + systemd-resolved',
      fw: 'ufw (frontend to nftables/iptables)',
      mac: 'AppArmor (aa-status)',
      apache: 'apache2 (/etc/apache2/)',
      sshUnit: 'ssh.service',
      ec2User: 'ubuntu (Ubuntu) / admin (Debian)'
    },
    rhel: {
      name: 'RHEL / Rocky / AlmaLinux',
      pkg: 'dnf (dnf install <pkg>) / rpm (.rpm)',
      libc: 'glibc',
      sh: '/bin/sh -> bash',
      net: 'NetworkManager (nmcli)',
      fw: 'firewalld (firewall-cmd --list-all)',
      mac: 'SELinux (sestatus / getenforce)',
      apache: 'httpd (/etc/httpd/)',
      sshUnit: 'sshd.service',
      ec2User: 'ec2-user / rocky / almalinux'
    },
    suse: {
      name: 'SUSE / openSUSE',
      pkg: 'zypper (zypper install <pkg>) / rpm (.rpm)',
      libc: 'glibc',
      sh: '/bin/sh -> bash',
      net: 'wicked or NetworkManager',
      fw: 'firewalld',
      mac: 'AppArmor / SELinux (version dependent)',
      apache: 'apache2',
      sshUnit: 'sshd.service',
      ec2User: 'ec2-user'
    },
    alpine: {
      name: 'Alpine Linux (Minimal Containers)',
      pkg: 'apk (apk add --no-cache <pkg>)',
      libc: 'musl libc + BusyBox userland',
      sh: '/bin/sh -> BusyBox ash (install bash separately if needed)',
      net: '/etc/network/interfaces (VM) or container net namespace',
      fw: 'nftables / iptables (VM)',
      mac: 'Minimal / container seccomp + host LSM',
      apache: 'apache2 (if installed)',
      sshUnit: 'sshd (OpenRC on VM)',
      ec2User: 'N/A (typically root or non-root app UID in container)'
    }
  };

  var COMMAND_ANATOMY = {
    find_logs: {
      cmd: 'sudo find /var/log -type f -name "*.log" 2>/dev/null',
      parts: [
        ['sudo', 'Privilege escalation wrapper — runs find as root so restricted log directories do not fail.'],
        ['find', 'External binary searched via $PATH (e.g., /usr/bin/find).'],
        ['/var/log', 'Starting search path argument.'],
        ['-type f -name "*.log"', 'Predicate options; quotes stop the shell from expanding *.log before find sees it.'],
        ['2>/dev/null', 'Redirects file descriptor 2 (stderr errors) away from terminal output.']
      ],
      exitNote: '0 = search succeeded; 1 = one or more directories inaccessible or syntax error.'
    },
    awk_pipe: {
      cmd: 'awk \'$9 >= 500 {print $1}\' access.log | sort | uniq -c | sort -rn',
      parts: [
        ['awk \'$9 >= 500 {print $1}\' access.log', 'Reads access.log, prints column 1 when column 9 HTTP code >= 500.'],
        ['|', 'Pipeline connects stdout (FD 1) of left command to stdin (FD 0) of right command.'],
        ['sort', 'Sorts lines so identical IPs become adjacent before uniq runs.'],
        ['uniq -c', 'Counts adjacent duplicate lines (-c prefixes counts).'],
        ['sort -rn', 'Sorts numerically (-n) in reverse descending order (-r).']
      ],
      exitNote: 'Without set -o pipefail, pipeline exit code equals only the final sort -rn status.'
    },
    chmod_sgid: {
      cmd: 'chmod 2750 /srv/team-builds',
      parts: [
        ['chmod', 'Changes inode mode bits via chmod(2) syscall.'],
        ['2750', 'Special=2 (SGID group inheritance), Owner=7 (rwx), Group=5 (r-x), Other=0 (---).'],
        ['/srv/team-builds', 'Target directory path argument.']
      ],
      exitNote: '0 = mode updated; 1 = EPERM / EACCES (not file owner or root) or ENOENT.'
    }
  };

  var KERNEL_LAYERS = [
    { name: 'User Application', ring: 'User Space (Unprivileged)', role: 'Runs application logic (nginx, python, curl). Cannot read raw disk blocks or network cards directly.', trace: 'Calls fopen("/etc/hosts", "r") in C/Python/Go.' },
    { name: 'Shell & GNU Utilities', ring: 'User Space (Unprivileged)', role: 'Parses command lines, expands globs/vars, sets up FD 0/1/2 redirections, spawns child processes.', trace: 'bash resolves /usr/bin/cat via $PATH and calls fork()+execve().' },
    { name: 'C Standard Library (glibc / musl)', ring: 'User Space Library', role: 'Wraps raw kernel ABI numbers into standard POSIX C functions and NSS identity/DNS lookups.', trace: 'glibc invokes syscall openat(AT_FDCWD, "/etc/hosts", O_RDONLY).' },
    { name: 'System Call ABI Boundary', ring: 'Privilege Transition Gate', role: 'CPU instruction (syscall) transitions safely into kernel mode and validates pointers, UID/GID, and permissions.', trace: 'Kernel checks ancestor dir +x and file mode 0644; denies invalid paths with EACCES/ENOENT.' },
    { name: 'Linux Kernel Subsystems', ring: 'Kernel Space (Privileged)', role: 'Scheduler, Virtual Memory/Page Cache, VFS (ext4/xfs/overlay2), TCP/IP stack, Namespaces & cgroups.', trace: 'Kernel reads inode & cached page blocks (or schedules NVMe I/O) and returns bytes to user buffer.' }
  ];

  var BOOT_STAGES = [
    { name: '1. Firmware (BIOS / UEFI)', role: 'Initializes CPU/RAM (POST) and locates boot storage. BIOS reads MBR sector 0; UEFI reads GPT + FAT32 EFI System Partition (/boot/efi).', diag: 'No bootable device -> verify UEFI NVRAM boot order, MBR/ESP partition, or attached cloud root EBS volume.' },
    { name: '2. Bootloader (GRUB2)', role: 'Presents kernel selection, passes kernel cmdline (root=UUID=...), and loads vmlinuz + initramfs into RAM.', diag: 'grub rescue> prompt -> inspect /boot/grub/grub.cfg (Ubuntu) or /boot/grub2/grub.cfg (RHEL) and root UUID.' },
    { name: '3. Kernel + initramfs', role: 'Decompresses kernel, loads NVMe/LVM/LUKS/filesystem drivers from RAM-based initramfs, mounts real / read-only, executes switch_root.', diag: 'Kernel panic / dracut shell -> missing storage driver in initramfs or corrupted root UUID.' },
    { name: '4. systemd (PID 1) & cloud-init', role: 'Mounts /etc/fstab filesystems, activates sockets/networking, runs cloud-init SSH key/user-data setup on Cloud VMs.', diag: 'emergency.target -> check bad /etc/fstab entries (add nofail to secondary data disks), run journalctl -b -p err.' },
    { name: '5. Target & Services', role: 'Converges on multi-user.target (servers) or graphical.target, starting sshd and application units.', diag: 'VM up but SSH fails -> check EC2 Serial Console, systemctl --failed, and sshd status.' }
  ];

  var FHS_NODES = {
    '/': 'Root directory — top of the single Linux filesystem tree where all disks and virtual trees mount.',
    '/etc': 'Host-wide configuration files (/etc/fstab, /etc/ssh/sshd_config, /etc/nginx/).',
    '/var/log': 'Variable runtime logs (/var/log/syslog or messages, auth.log/secure, journal). Rotate to prevent disk-full!',
    '/home': 'Regular users\' personal home directories (e.g., /home/ubuntu/.ssh/authorized_keys).',
    '/usr': 'Read-mostly user-space binaries, shared libraries, and documentation (/usr/bin, /usr/lib).',
    '/boot': 'Linux kernel (vmlinuz), initramfs, and GRUB files (/boot/efi for UEFI ESP).',
    '/tmp': 'Shared scratch space (sticky bit 1777 — anyone can create, only owner/root can delete own entries).',
    '/proc': 'Virtual procfs (in-memory only!): process PID directories, /proc/meminfo, /proc/cpuinfo, /proc/cmdline.',
    '/sys': 'Virtual sysfs (in-memory only!): kernel device hierarchy, block devices, and cgroup v2 controls (/sys/fs/cgroup).',
    '/dev': 'Device nodes (/dev/nvme0n1, /dev/null, /dev/zero, /dev/urandom).',
    '/mnt/data': 'Common mount point for attached storage (e.g., formatted AWS EBS data volume mounted via UUID + nofail).'
  };

  function resolvePath(cwd, target) {
    var base = (cwd || '/').trim() || '/';
    var inp = (target || '').trim() || '.';
    if (inp === '~' || inp.indexOf('~/') === 0) {
      inp = '/home/ubuntu' + inp.slice(1);
    }
    var isAbs = inp.charAt(0) === '/';
    var parts = (isAbs ? inp : base + '/' + inp).split('/');
    var stack = [];
    for (var i = 0; i < parts.length; i++) {
      var seg = parts[i];
      if (!seg || seg === '.') continue;
      if (seg === '..') {
        if (stack.length > 0) stack.pop();
      } else {
        stack.push(seg);
      }
    }
    var resolved = '/' + stack.join('/');
    return {
      isAbsolute: isAbs,
      resolved: resolved,
      note: isAbs
        ? 'Absolute path starts at / regardless of current working directory.'
        : 'Relative path resolved from working directory ' + base + '.'
    };
  }

  function render(container) {
    // Distro Selector
    var distroSelect = document.getElementById('distroSelect');
    var distroOut = document.getElementById('distroOut');
    if (distroSelect && distroOut) {
      function showDistro() {
        var d = DISTROS[distroSelect.value] || DISTROS.ubuntu;
        distroOut.innerHTML =
          '<h3>' + d.name + '</h3>' +
          '<ul>' +
          '<li><strong>Package Manager:</strong> <code>' + d.pkg + '</code></li>' +
          '<li><strong>C Library:</strong> ' + d.libc + '</li>' +
          '<li><strong>Shell (/bin/sh):</strong> ' + d.sh + '</li>' +
          '<li><strong>Networking:</strong> ' + d.net + '</li>' +
          '<li><strong>Host Firewall:</strong> ' + d.fw + '</li>' +
          '<li><strong>MAC Security:</strong> ' + d.mac + '</li>' +
          '<li><strong>Apache / SSH Units:</strong> <code>' + d.apache + '</code> / <code>' + d.sshUnit + '</code></li>' +
          '<li><strong>Typical Cloud Admin User:</strong> <code>' + d.ec2User + '</code></li>' +
          '</ul>';
      }
      distroSelect.addEventListener('change', showDistro);
      showDistro();
    }

    // Command Anatomy
    var cmdSelect = document.getElementById('cmdAnatomySelect');
    var cmdOut = document.getElementById('cmdAnatomyOut');
    if (cmdSelect && cmdOut) {
      function showAnatomy() {
        var item = COMMAND_ANATOMY[cmdSelect.value] || COMMAND_ANATOMY.find_logs;
        var rows = item.parts.map(function (p) {
          return '<li><code>' + p[0].replace(/</g, '&lt;') + '</code> — ' + p[1] + '</li>';
        }).join('');
        cmdOut.innerHTML = '<div class="terminal">$ ' + item.cmd.replace(/</g, '&lt;') + '</div><ul>' + rows + '</ul><p><strong>Exit Status:</strong> ' + item.exitNote + '</p>';
      }
      cmdSelect.addEventListener('change', showAnatomy);
      showAnatomy();
    }

    // Kernel vs User Space Explorer
    var kernBtns = document.getElementById('kernelBtns');
    var kernOut = document.getElementById('kernelOut');
    if (kernBtns && kernOut) {
      function showKernel(idx) {
        Array.prototype.slice.call(kernBtns.children).forEach(function (b, j) {
          b.setAttribute('aria-pressed', j === idx ? 'true' : 'false');
        });
        var k = KERNEL_LAYERS[idx];
        kernOut.innerHTML = '<h3>' + k.name + ' <span class="badge">' + k.ring + '</span></h3><p>' + k.role + '</p><p><strong>Syscall trace example:</strong> <code>' + k.trace + '</code></p>';
      }
      kernBtns.innerHTML = '';
      KERNEL_LAYERS.forEach(function (k, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        btn.textContent = k.name;
        btn.addEventListener('click', function () { showKernel(i); });
        kernBtns.appendChild(btn);
      });
      showKernel(0);
    }

    // Boot Process Explorer
    var bootBtns = document.getElementById('bootBtns');
    var bootOut = document.getElementById('bootOut');
    if (bootBtns && bootOut) {
      function showBoot(idx) {
        Array.prototype.slice.call(bootBtns.children).forEach(function (b, j) {
          b.setAttribute('aria-pressed', j === idx ? 'true' : 'false');
        });
        var st = BOOT_STAGES[idx];
        bootOut.innerHTML = '<h3>' + st.name + '</h3><p>' + st.role + '</p><div class="callout callout-warn"><strong>Failure Diagnostic:</strong> ' + st.diag + '</div>';
      }
      bootBtns.innerHTML = '';
      BOOT_STAGES.forEach(function (st, i) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        btn.textContent = st.name;
        btn.addEventListener('click', function () { showBoot(i); });
        bootBtns.appendChild(btn);
      });
      showBoot(0);
    }

    // FHS Tree & Path Resolver
    var fhsBtns = document.getElementById('fhsBtns');
    var fhsOut = document.getElementById('fhsOut');
    if (fhsBtns && fhsOut) {
      var keys = Object.keys(FHS_NODES);
      function showFhs(key) {
        Array.prototype.slice.call(fhsBtns.children).forEach(function (b) {
          b.setAttribute('aria-pressed', b.textContent === key ? 'true' : 'false');
        });
        fhsOut.innerHTML = '<h3><code>' + key + '</code></h3><p>' + FHS_NODES[key] + '</p>';
      }
      fhsBtns.innerHTML = '';
      keys.forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn mono';
        b.textContent = k;
        b.addEventListener('click', function () { showFhs(k); });
        fhsBtns.appendChild(b);
      });
      showFhs('/');
    }

    var cwdSel = document.getElementById('pathCwd');
    var pathInput = document.getElementById('pathTarget');
    var pathResOut = document.getElementById('pathResOut');
    if (cwdSel && pathInput && pathResOut) {
      function updatePath() {
        var r = resolvePath(cwdSel.value, pathInput.value);
        pathResOut.innerHTML = '<strong>Resolved Path:</strong> <code>' + r.resolved.replace(/</g, '&lt;') + '</code> (' + (r.isAbsolute ? 'Absolute' : 'Relative') + ')<br><span>' + r.note + '</span>';
      }
      cwdSel.addEventListener('change', updatePath);
      pathInput.addEventListener('input', updatePath);
      Array.prototype.slice.call(document.querySelectorAll('[data-path-preset]')).forEach(function (btn) {
        btn.addEventListener('click', function () {
          pathInput.value = btn.getAttribute('data-path-preset');
          updatePath();
        });
      });
      updatePath();
    }
  }

  var api = {
    resolvePath: resolvePath,
    render: render
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LinuxLab = root.LinuxLab || {};
    root.LinuxLab.Fundamentals = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
