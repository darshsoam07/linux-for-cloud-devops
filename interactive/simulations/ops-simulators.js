(function (root) {
  'use strict';

  function calculateCidr(cidrInput) {
    var m = String(cidrInput || '').trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
    if (!m) return null;
    var octs = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
    var prefix = Number(m[5]);
    if (octs.some(function (o) { return o < 0 || o > 255; }) || prefix < 0 || prefix > 32) return null;

    var ipInt = (((octs[0] << 24) >>> 0) + (octs[1] << 16) + (octs[2] << 8) + octs[3]) >>> 0;
    var maskInt = prefix === 0 ? 0 : ((0xffffffff << (32 - prefix)) >>> 0);
    var netInt = (ipInt & maskInt) >>> 0;
    var bcastInt = (netInt | (~maskInt >>> 0)) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var usableStandard = prefix >= 31 ? (prefix === 32 ? 1 : 2) : Math.max(0, total - 2);
    var awsUsable = total >= 5 ? total - 5 : 0;

    function intToIp(n) {
      return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
    }

    return {
      ip: octs.join('.'),
      prefix: prefix,
      mask: intToIp(maskInt),
      network: intToIp(netInt),
      broadcast: intToIp(bcastInt),
      firstUsable: prefix >= 31 ? intToIp(netInt) : intToIp((netInt + 1) >>> 0),
      lastUsable: prefix >= 31 ? intToIp(bcastInt) : intToIp((bcastInt - 1) >>> 0),
      totalAddresses: total,
      usableStandard: usableStandard,
      awsVpcUsable: awsUsable
    };
  }

  function validateCronField(expr, min, max) {
    var s = String(expr || '').trim();
    if (!s) return false;
    var parts = s.split(',');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) return false;
      var stepSplit = p.split('/');
      if (stepSplit.length > 2) return false;
      if (stepSplit.length === 2) {
        if (!/^\d+$/.test(stepSplit[1]) || Number(stepSplit[1]) < 1) return false;
      }
      var base = stepSplit[0];
      if (base === '*') continue;
      if (/^\d+$/.test(base)) {
        var n = Number(base);
        if (n < min || n > max) return false;
        continue;
      }
      var rng = base.match(/^(\d+)-(\d+)$/);
      if (!rng) return false;
      var a = Number(rng[1]), b = Number(rng[2]);
      if (a < min || b > max || a > b) return false;
    }
    return true;
  }

  function evaluateCron(min, hr, dom, mon, dow, cmd) {
    var valid =
      validateCronField(min, 0, 59) &&
      validateCronField(hr, 0, 23) &&
      validateCronField(dom, 1, 31) &&
      validateCronField(mon, 1, 12) &&
      validateCronField(dow, 0, 7);

    if (!valid) {
      return { valid: false, summary: 'Invalid field range or syntax. Check numeric bounds (min 0-59, hr 0-23, dom 1-31, mon 1-12, dow 0-7).' };
    }

    var notes = [];
    if (dom !== '*' && dow !== '*') {
      notes.push('Warning: Both Day-of-Month and Day-of-Week are specified — Vixie/Cronie runs when EITHER matches (logical OR), not both!');
    }
    var command = String(cmd || '').trim() || '/usr/local/bin/health-check.sh';
    if (command.charAt(0) !== '/') {
      notes.push('Use an absolute binary/script path (e.g., /usr/local/bin/...) because crond starts with minimal PATH.');
    }
    if (command.indexOf('%') >= 0) {
      notes.push('Warning: Unescaped % in crontab acts as newline; escape as \\% or put command inside a script.');
    }

    var desc = 'Minute [' + min + '], Hour [' + hr + '], Day-of-Month [' + dom + '], Month [' + mon + '], Day-of-Week [' + dow + '].';
    var line = min + ' ' + hr + ' ' + dom + ' ' + mon + ' ' + dow + ' /usr/bin/flock -n /tmp/job.lock ' + command + ' >> /var/log/job.log 2>&1';
    return { valid: true, summary: desc, line: line, notes: notes };
  }

  function render() {
    // 1. Process Simulator
    var procSel = document.getElementById('procTarget');
    var procOut = document.getElementById('procOut');
    if (procSel && procOut) {
      var procs = {
        nginx: { pid: 1420, ppid: 1, stat: 'Ss', note: 'Healthy web worker parent supervised by systemd.' },
        dstate: { pid: 2218, ppid: 1980, stat: 'D', note: 'Stuck in uninterruptible kernel I/O sleep (hung NFS/disk).' },
        zombie: { pid: 2994, ppid: 1980, stat: 'Z', note: 'Exited child <defunct>; parent PID 1980 has not called wait().' },
        container_sh: { pid: 1, ppid: 0, stat: 'Ss', note: 'Shell-form /bin/sh -c PID 1 inside container (may ignore SIGTERM).' }
      };
      var currentProcKey = procSel.value;
      var procState = 'alive';
      function showProc(msg) {
        var p = procs[currentProcKey];
        procOut.innerHTML =
          '<div class="terminal">[SIMULATED] PID=' + p.pid + '  PPID=' + p.ppid + '  STAT=' + p.stat + '  STATUS=' + procState + '\n' + p.note + (msg ? '\n> ' + msg : '') + '</div>';
      }
      procSel.addEventListener('change', function () {
        currentProcKey = procSel.value;
        procState = currentProcKey === 'zombie' ? 'defunct (already exited)' : 'alive';
        showProc('');
      });
      Array.prototype.slice.call(document.querySelectorAll('[data-proc-sig]')).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var sig = btn.getAttribute('data-proc-sig');
          if (currentProcKey === 'zombie') {
            showProc('Sent ' + sig + ' to PID 2994: NO EFFECT. Zombies are already terminated; signal or restart PPID 1980 so PID 1 reaps it.');
          } else if (currentProcKey === 'dstate' && (sig === 'SIGTERM' || sig === 'SIGKILL')) {
            showProc('Sent ' + sig + ' to PID 2218 (STAT=D): DEFERRED! Uninterruptible I/O sleep ignores signals until disk/NFS I/O returns or times out.');
          } else if (currentProcKey === 'container_sh' && sig === 'SIGTERM') {
            showProc('Sent SIGTERM to /bin/sh PID 1: IGNORED by shell PID 1! Container stalls for grace timeout then receives SIGKILL (Exit 137). Use exec-form CMD.');
          } else if (sig === 'SIGTERM') {
            procState = 'exited cleanly (Exit 143 = 128+15)';
            showProc('SIGTERM (15): Application caught signal, flushed logs, closed sockets, exited cleanly.');
          } else if (sig === 'SIGKILL') {
            procState = 'terminated immediately (Exit 137 = 128+9)';
            showProc('SIGKILL (9): Kernel destroyed process immediately without cleanup handlers.');
          } else if (sig === 'SIGHUP') {
            showProc('SIGHUP (1): Reload signal delivered; daemon reloads configuration without dropping PID.');
          }
        });
      });
      showProc('');
    }

    // 2. Networking, DNS, Port Triage & CIDR
    var netStages = [
      ['1. Application', 'App requests URL/port (e.g., https://api.internal:443).', 'Verify configured endpoint, proxy vars, and exact app error text.'],
      ['2. DNS Lookup', 'OSS NSS (/etc/hosts -> /etc/resolv.conf) maps name to IP.', 'Run getent hosts NAME (OS path) vs dig NAME (direct DNS).'],
      ['3. Routing & ARP', 'Kernel chooses outgoing interface & next-hop gateway.', 'Run ip route get <IP> and ip neigh.'],
      ['4. Cloud SG / NACL', 'VPC Security Group (stateful) & Subnet NACL (stateless) evaluate traffic before VM NIC.', 'Verify inbound port & source CIDR plus NACL ephemeral return ports (1024-65535).'],
      ['5. Host Firewall', 'Linux ufw / firewalld / nftables inspects packet inside guest kernel.', 'Check sudo ufw status or sudo firewall-cmd --list-all.'],
      ['6. TCP & Socket', 'SYN -> SYN-ACK -> ACK against process listening on IP:port.', 'Run sudo ss -tulpn: confirm 0.0.0.0:PORT vs 127.0.0.1:PORT; ECONNREFUSED = RST; timeout = drop.']
    ];
    var netBtns = document.getElementById('netBtns');
    var netOut = document.getElementById('netOut');
    if (netBtns && netOut) {
      function showNet(i) {
        Array.prototype.slice.call(netBtns.children).forEach(function (b, j) {
          b.setAttribute('aria-pressed', i === j ? 'true' : 'false');
        });
        netOut.innerHTML = '<h3>' + netStages[i][0] + '</h3><p>' + netStages[i][1] + '</p><p><strong>Diagnostic check:</strong> <code>' + netStages[i][2] + '</code></p>';
      }
      netBtns.innerHTML = '';
      netStages.forEach(function (st, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn';
        b.textContent = st[0];
        b.addEventListener('click', function () { showNet(i); });
        netBtns.appendChild(b);
      });
      showNet(0);
    }

    var cidrIn = document.getElementById('cidrInput');
    var cidrOut = document.getElementById('cidrOut');
    if (cidrIn && cidrOut) {
      function updateCidr() {
        var r = calculateCidr(cidrIn.value);
        if (!r) {
          cidrOut.innerHTML = '<div class="callout callout-danger">Enter valid IPv4 CIDR such as <code>10.0.1.42/26</code> or <code>192.168.10.0/24</code>.</div>';
          return;
        }
        cidrOut.innerHTML =
          '<div class="perm-output">' +
          '<div><span>Network</span><strong>' + r.network + '/' + r.prefix + '</strong></div>' +
          '<div><span>Subnet Mask</span><strong>' + r.mask + '</strong></div>' +
          '<div><span>Broadcast</span><strong>' + r.broadcast + '</strong></div>' +
          '<div><span>Usable (Std / AWS VPC)</span><strong>' + r.usableStandard + ' / ' + r.awsVpcUsable + '</strong></div>' +
          '</div>' +
          '<p>Standard usable host range: <code>' + r.firstUsable + '</code> – <code>' + r.lastUsable + '</code> (total IPs: ' + r.totalAddresses + ').</p>';
      }
      cidrIn.addEventListener('input', updateCidr);
      updateCidr();
    }

    // 3. systemd & journalctl simulator
    var svcOut = document.getElementById('svcOut');
    var svcFilter = document.getElementById('journalFilter');
    if (svcOut) {
      var unitState = { active: 'inactive (dead)', enabled: 'disabled', configOk: true };
      var logs = [
        { level: 'info', msg: 'Nov 26 09:00:01 host systemd[1]: Starting Nginx web server...' },
        { level: 'info', msg: 'Nov 26 09:00:02 host systemd[1]: Started nginx.service.' },
        { level: 'err', msg: 'Nov 26 09:14:22 host nginx[1420]: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)' },
        { level: 'err', msg: 'Nov 26 09:14:22 host systemd[1]: nginx.service: Failed with result exit-code.' }
      ];
      function renderSvc(note) {
        var flt = svcFilter ? svcFilter.value : 'all';
        var filtered = logs.filter(function (l) { return flt === 'all' || l.level === flt; })
          .map(function (l) { return l.msg; }).join('\n');
        svcOut.innerHTML =
          '<div class="terminal">[SIMULATED] nginx.service\nLoaded: loaded (/lib/systemd/system/nginx.service; ' + unitState.enabled + ')\nActive: ' + unitState.active + (note ? '\nAction: ' + note : '') + '\n\n--- journalctl -u nginx ---\n' + filtered + '</div>';
      }
      Array.prototype.slice.call(document.querySelectorAll('[data-svc-act]')).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var act = btn.getAttribute('data-svc-act');
          if (act === 'start') { unitState.active = 'active (running)'; renderSvc('Started immediately (does NOT persist across reboot unless enabled).'); }
          else if (act === 'stop') { unitState.active = 'inactive (dead)'; renderSvc('Stopped runtime process (boot enablement unchanged: ' + unitState.enabled + ').'); }
          else if (act === 'enable') { unitState.enabled = 'enabled'; renderSvc('Created boot symlink under multi-user.target.wants (runtime unchanged).'); }
          else if (act === 'disable') { unitState.enabled = 'disabled'; renderSvc('Removed boot symlink (runtime unchanged; never disable sshd remotely!).'); }
          else if (act === 'enable-now') { unitState.enabled = 'enabled'; unitState.active = 'active (running)'; renderSvc('Both enabled for boot AND started now.'); }
        });
      });
      if (svcFilter) svcFilter.addEventListener('change', function () { renderSvc(''); });
      renderSvc('');
    }

    // 4. Bash Quoting & Pipefail Lab
    var bashSel = document.getElementById('bashScenario');
    var bashOut = document.getElementById('bashOut');
    if (bashSel && bashOut) {
      var bashScenarios = {
        quote_double: '$ file="prod error.log"\n$ ls -l "$file"\n# SAFE: Double quotes expand $file to ONE argument ("prod error.log"). Exit 0.',
        quote_unquoted: '$ file="prod error.log"\n$ ls -l $file\n# BUG: Word splitting splits into TWO paths: "prod" and "error.log" -> No such file or directory! Exit 2.',
        quote_single: '$ file="prod error.log"\n$ echo \'$file\'\n# LITERAL: Prints literal text $file without expanding variable.',
        pipe_no: '$ false | true; echo $?\n# Exit code: 0   (HIDDEN FAILURE! Pipeline masked false exit 1 because pipefail is OFF.)',
        pipe_yes: '$ set -o pipefail\n$ false | true; echo $?\n# Exit code: 1   (CAUGHT! pipefail returns rightmost non-zero command status.)',
        redir_order: '$ cmd > out.log 2>&1   # Both stdout(1) and stderr(2) -> out.log\n$ cmd 2>&1 > out.log   # BUG: stderr stays on screen, only stdout goes to out.log!'
      };
      function showBash() {
        bashOut.textContent = '[SIMULATED BASH BEHAVIOR]\n' + (bashScenarios[bashSel.value] || '');
      }
      bashSel.addEventListener('change', showBash);
      showBash();
    }

    // 5. Cron Builder
    var cronInputs = ['cronMin', 'cronHr', 'cronDom', 'cronMon', 'cronDow', 'cronCmd'];
    var cronOut = document.getElementById('cronOut');
    if (document.getElementById('cronMin') && cronOut) {
      function updateCron() {
        var r = evaluateCron(
          document.getElementById('cronMin').value,
          document.getElementById('cronHr').value,
          document.getElementById('cronDom').value,
          document.getElementById('cronMon').value,
          document.getElementById('cronDow').value,
          document.getElementById('cronCmd').value
        );
        if (!r.valid) {
          cronOut.innerHTML = '<div class="callout callout-danger">' + r.summary + '</div>';
          return;
        }
        var noteHtml = r.notes.length ? '<div class="callout callout-warn"><ul>' + r.notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul></div>' : '';
        cronOut.innerHTML = '<p><strong>Schedule meaning:</strong> ' + r.summary + '</p><div class="terminal">' + r.line.replace(/</g, '&lt;') + '</div>' + noteHtml;
      }
      cronInputs.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.addEventListener('input', updateCron);
      });
      Array.prototype.slice.call(document.querySelectorAll('[data-cron-preset]')).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var p = btn.getAttribute('data-cron-preset').split(' ');
          document.getElementById('cronMin').value = p[0];
          document.getElementById('cronHr').value = p[1];
          document.getElementById('cronDom').value = p[2];
          document.getElementById('cronMon').value = p[3];
          document.getElementById('cronDow').value = p[4];
          updateCron();
        });
      });
      updateCron();
    }

    // 6. Security Reasoning Explorer
    var secSg = document.getElementById('secSg');
    var secFw = document.getElementById('secFw');
    var secKey = document.getElementById('secKeyPerm');
    var secMac = document.getElementById('secMac');
    var secOut = document.getElementById('secOut');
    if (secSg && secOut) {
      function evalSec() {
        var sgOk = secSg.value === 'allow';
        var fwOk = secFw.value === 'allow';
        var keyOk = secKey.value === '600';
        var macOk = secMac.value === 'ok';
        var msgs = [];
        if (!sgOk) msgs.push('Blocked at Cloud Security Group / NACL before packet reaches VM NIC (Timeout).');
        else if (!fwOk) msgs.push('Passed Cloud SG, but dropped by Linux host firewall (ufw/firewalld/nftables).');
        else if (!keyOk) msgs.push('Network path open, but OpenSSH rejects client key because mode is looser than 600 (UNPROTECTED PRIVATE KEY FILE).');
        else if (!macOk) msgs.push('Network & SSH passed, but SELinux/AppArmor MAC denies access to mislabeled directory (inspect ausearch / restorecon — do NOT disable MAC).');
        else msgs.push('ALL LAYERS PASSED: Cloud SG + Host Firewall + SSH 600 Key + DAC/MAC allow authorized access.');
        secOut.className = 'callout ' + ((sgOk && fwOk && keyOk && macOk) ? 'callout-ok' : 'callout-danger');
        secOut.textContent = msgs[0];
      }
      [secSg, secFw, secKey, secMac].forEach(function (el) { if (el) el.addEventListener('change', evalSec); });
      evalSec();
    }

    // 7. Docker Explorer
    var docMode = document.getElementById('dockerMountType');
    var docOut = document.getElementById('dockerMountOut');
    if (docMode && docOut) {
      var mounts = {
        volume: 'Named Volume (-v pgdata:/var/lib/postgresql/data): Managed by Docker under /var/lib/docker/volumes/. Survives container removal (docker rm), portable across hosts, and handles Linux file ownership cleanly.',
        bind: 'Bind Mount (-v /srv/app:/app): Maps explicit host directory into container mnt namespace. Beware UID/GID mismatches between container USER and host owner, plus SELinux :Z/:z labels on RHEL.',
        tmpfs: 'tmpfs Mount (--tmpfs /run/secrets): Stored strictly in host RAM, never touches container overlay2 disk layers, and vanishes when container stops — ideal for volatile runtime secrets.'
      };
      function showDocker() {
        docOut.textContent = mounts[docMode.value] || mounts.volume;
      }
      docMode.addEventListener('change', showDocker);
      showDocker();
    }

    // 8. SRE Diagnostic Decision Trees
    var trees = {
      cpu: {
        title: 'High CPU / High Load Average',
        steps: [
          'Check CPU cores and load: nproc && uptime',
          'Inspect runnable (r) vs blocked I/O (b), %wa, and cloud %st: vmstat 1 5',
          'If r > cores and %us/%sy high -> find process: ps -eo pid,ppid,stat,%cpu,comm --sort=-%cpu | head',
          'If b > 0 and %wa high -> NOT CPU bound! Run iostat -xz 1 to inspect storage queue/EBS IOPS.',
          'If %st high -> Cloud hypervisor steal / burstable CPU credit exhaustion.'
        ]
      },
      memory: {
        title: 'Memory Exhaustion / OOM Kill',
        steps: [
          'Check MemAvailable (not just free): free -h',
          'Check active swap thrashing (si/so): vmstat 1 5',
          'Inspect kernel OOM killer logs: sudo dmesg -T | grep -i -E "oom|killed process"',
          'For containers (Exit 137): docker inspect NAME --format "{{.State.OOMKilled}} {{.State.ExitCode}}"',
          'Profile top RSS consumers: ps -eo pid,rss,comm --sort=-rss | head (RSS in KiB).'
        ]
      },
      disk: {
        title: 'Disk Full / No Space Left on Device',
        steps: [
          'Check BOTH block capacity and inodes: df -hT && df -i',
          'If df -i is 100% -> locate tiny-file directory cleanly before pruning.',
          'Sum top directories staying on one filesystem: sudo du -xhd1 /var',
          'If df -h shows full but du is small -> check deleted-but-open files: sudo lsof +L1',
          'Reload/rotate owning daemon cleanly instead of running rm on active open logs.'
        ]
      },
      dns: {
        title: 'DNS & Connectivity Failure',
        steps: [
          'Verify NIC & route first: ip -br addr && ip route get <DEST_IP>',
          'Test OS NSS lookup vs direct DNS: getent hosts NAME vs dig @8.8.8.8 NAME',
          'Check /etc/resolv.conf (or resolvectl status on systemd-resolved)',
          'Verify local socket binding: sudo ss -tulpn (0.0.0.0 vs 127.0.0.1)',
          'Distinguish TCP Connection Refused (no listener) from Timeout (SG/NACL/firewall drop) with curl -Iv.'
        ]
      },
      service: {
        title: 'Failed systemd Service',
        steps: [
          'Confirm exact failed unit: systemctl --failed && systemctl status UNIT --no-pager',
          'Read unit journal logs BEFORE restarting: sudo journalctl -u UNIT -b -n 100 --no-pager',
          'Validate configuration syntax (e.g., sudo nginx -t, sudo sshd -t, systemd-analyze verify UNIT)',
          'Check port collisions (sudo ss -tulpn), file traversal (namei -l), and SELinux/AppArmor denials.',
          'Apply minimal fix, reload/restart, verify health endpoint, and verify systemctl is-enabled.'
        ]
      }
    };
    var treeSel = document.getElementById('treeSelect');
    var treeOut = document.getElementById('treeOut');
    if (treeSel && treeOut) {
      function showTree() {
        var t = trees[treeSel.value] || trees.cpu;
        treeOut.innerHTML = '<h3>' + t.title + '</h3><ol>' +
          t.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') +
          '</ol><div class="callout callout-warn"><strong>Safety First:</strong> Gather evidence before restarting units, deleting logs, or modifying firewall rules.</div>';
      }
      treeSel.addEventListener('change', showTree);
      showTree();
    }
  }

  var api = {
    calculateCidr: calculateCidr,
    validateCronField: validateCronField,
    evaluateCron: evaluateCron,
    render: render
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LinuxLab = root.LinuxLab || {};
    root.LinuxLab.Sims = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
