(function (root) {
  'use strict';

  var MODULES = [
    { id: '01', title: 'Linux Fundamentals', difficulty: 'Beginner', focus: 'Kernel vs distro, shell, PATH, cloud AMIs', doc: '../01-Linux-Fundamentals/README.md', lab: '../labs/00-Environment-Setup/README.md', tab: 'fundamentals' },
    { id: '02', title: 'Architecture & Boot Process', difficulty: 'Beginner', focus: 'Syscalls, BIOS/UEFI, GRUB2, initramfs, systemd', doc: '../02-Linux-Architecture-and-Boot-Process/README.md', lab: '../labs/01-Linux-Command-Basics/README.md', tab: 'boot' },
    { id: '03', title: 'Filesystem & FHS', difficulty: 'Beginner', focus: 'FHS tree, inodes, hard vs sym links, /proc, EBS', doc: '../03-Linux-Filesystem-and-FHS/README.md', lab: '../labs/02-Filesystem/README.md', tab: 'filesystem' },
    { id: '04', title: 'Commands & Text Processing', difficulty: 'Beginner', focus: 'find, grep, awk, sed, FD 0/1/2 streams, pipes', doc: '../04-Linux-Commands-and-Text-Processing/README.md', lab: '../labs/01-Linux-Command-Basics/README.md', tab: 'fundamentals' },
    { id: '05', title: 'Basics Rapid Revision', difficulty: 'Beginner', focus: '60-second server inspection drill & command matrix', doc: '../05-Linux-Basics-Rapid-Revision/README.md', lab: '../labs/01-Linux-Command-Basics/README.md', tab: 'quizzes' },
    { id: '06', title: 'File Permissions & ACL', difficulty: 'Intermediate', focus: 'chmod, umask, SUID/SGID/sticky, POSIX ACL mask', doc: '../06-File-Permissions-and-ACL/README.md', lab: '../labs/03-Permissions/README.md', tab: 'permissions' },
    { id: '07', title: 'Linux Users & Groups', difficulty: 'Intermediate', focus: 'UID/GID, passwd/shadow/group, getent, visudo', doc: '../07-Linux-Users-and-Groups/README.md', lab: '../labs/04-Users-and-Groups/README.md', tab: 'quizzes' },
    { id: '08', title: 'Process Management', difficulty: 'Intermediate', focus: 'fork/exec, R/S/D/T/Z states, SIGTERM/SIGKILL, PID 1', doc: '../08-Process-Management/README.md', lab: '../labs/05-Process-Management/README.md', tab: 'processes' },
    { id: '09', title: 'Memory, CPU & Performance', difficulty: 'Intermediate', focus: 'Load avg, page cache vs available, OOM, iostat, %st', doc: '../09-Memory-CPU-and-Performance/README.md', lab: '../labs/06-System-Monitoring/README.md', tab: 'troubleshooting' },
    { id: '10', title: 'Networking & DNS', difficulty: 'Intermediate', focus: 'ip, ss, DNS/getent, CIDR, TCP states, SSH, SG vs FW', doc: '../10-Linux-Networking-and-DNS/README.md', lab: '../labs/07-Networking/README.md', tab: 'networking' },
    { id: '11', title: 'Services, Logs & Admin', difficulty: 'Intermediate', focus: 'systemctl, journalctl, logrotate, Nginx, apt/dnf', doc: '../11-Services-Logs-and-System-Administration/README.md', lab: '../labs/08-Systemd-and-Logs/README.md', tab: 'services' },
    { id: '12', title: 'Bash & Shell Scripting', difficulty: 'Intermediate', focus: 'set -Eeuo pipefail, quoting, traps, exit codes', doc: '../12-Bash-and-Shell-Scripting/README.md', lab: '../labs/09-Bash-Scripting/README.md', tab: 'bash' },
    { id: '13', title: 'Cron & Automation', difficulty: 'Intermediate', focus: '5-field cron, minimal PATH, flock, systemd timers', doc: '../13-Cron-and-Automation/README.md', lab: '../labs/10-Cron-Automation/README.md', tab: 'cron' },
    { id: '14', title: 'Linux Security', difficulty: 'Advanced', focus: 'SSH hardening, ufw/firewalld/nft, SELinux/AppArmor, IMDSv2', doc: '../14-Linux-Security/README.md', lab: '../labs/11-Linux-Security/README.md', tab: 'security' },
    { id: '15', title: 'Linux & Docker Containers', difficulty: 'Advanced', focus: 'Namespaces, cgroups, overlay2, mounts, K8s nodes', doc: '../15-Linux-and-Docker-Containers/README.md', lab: '../labs/12-Docker-Linux-Fundamentals/README.md', tab: 'docker' },
    { id: '16', title: 'Linux Troubleshooting', difficulty: 'Advanced', focus: 'USE triage, deleted-open FDs, inodes, RCA runbooks', doc: '../16-Linux-Troubleshooting/README.md', lab: '../labs/13-Production-Troubleshooting/README.md', tab: 'troubleshooting' },
    { id: '17', title: 'Linux Interview Questions', difficulty: 'All Levels', focus: '17-domain Q&A bank, scenarios & misconceptions', doc: '../17-Linux-Interview-Questions/README.md', lab: '../labs/14-Capstone/README.md', tab: 'quizzes' },
    { id: '18', title: 'Command Cheat Sheet', difficulty: 'All Levels', focus: 'Task-grouped commands, distros & risk warnings', doc: '../18-Linux-Command-Cheat-Sheet/README.md', lab: '../LABS-INDEX.md', tab: 'roadmap' }
  ];

  var LABS = [
    { id: 'lab00', num: '00', title: 'Environment Setup', difficulty: 'Beginner', path: '../labs/00-Environment-Setup/README.md' },
    { id: 'lab01', num: '01', title: 'Linux Command Basics', difficulty: 'Beginner', path: '../labs/01-Linux-Command-Basics/README.md' },
    { id: 'lab02', num: '02', title: 'Filesystem & Inodes', difficulty: 'Beginner', path: '../labs/02-Filesystem/README.md' },
    { id: 'lab03', num: '03', title: 'Permissions & ACLs', difficulty: 'Intermediate', path: '../labs/03-Permissions/README.md' },
    { id: 'lab04', num: '04', title: 'Users & Groups', difficulty: 'Intermediate', path: '../labs/04-Users-and-Groups/README.md' },
    { id: 'lab05', num: '05', title: 'Process Management', difficulty: 'Intermediate', path: '../labs/05-Process-Management/README.md' },
    { id: 'lab06', num: '06', title: 'System Monitoring', difficulty: 'Intermediate', path: '../labs/06-System-Monitoring/README.md' },
    { id: 'lab07', num: '07', title: 'Networking & DNS', difficulty: 'Intermediate', path: '../labs/07-Networking/README.md' },
    { id: 'lab08', num: '08', title: 'systemd & Logs', difficulty: 'Intermediate', path: '../labs/08-Systemd-and-Logs/README.md' },
    { id: 'lab09', num: '09', title: 'Bash Scripting', difficulty: 'Intermediate', path: '../labs/09-Bash-Scripting/README.md' },
    { id: 'lab10', num: '10', title: 'Cron Automation', difficulty: 'Intermediate', path: '../labs/10-Cron-Automation/README.md' },
    { id: 'lab11', num: '11', title: 'Linux Security', difficulty: 'Advanced', path: '../labs/11-Linux-Security/README.md' },
    { id: 'lab12', num: '12', title: 'Docker Fundamentals', difficulty: 'Advanced', path: '../labs/12-Docker-Linux-Fundamentals/README.md' },
    { id: 'lab13', num: '13', title: 'Production Troubleshooting', difficulty: 'Advanced', path: '../labs/13-Production-Troubleshooting/README.md' },
    { id: 'lab14', num: '14', title: 'Capstone Incident Lab', difficulty: 'Advanced', path: '../labs/14-Capstone/README.md' }
  ];

  function setupTabs(onSwitch) {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
    var panels = Array.prototype.slice.call(document.querySelectorAll('[role="tabpanel"]'));

    function activate(tabId, updateHash) {
      var target = tabs.find(function (t) { return t.dataset.tab === tabId; }) || tabs[0];
      if (!target) return;
      var activeId = target.dataset.tab;
      tabs.forEach(function (t) {
        var sel = t.dataset.tab === activeId;
        t.setAttribute('aria-selected', sel ? 'true' : 'false');
        t.tabIndex = sel ? 0 : -1;
      });
      panels.forEach(function (p) {
        p.hidden = p.dataset.panel !== activeId;
      });
      if (updateHash && typeof window !== 'undefined' && window.history && window.history.replaceState) {
        window.history.replaceState(null, '', '#' + activeId);
      }
      if (typeof onSwitch === 'function') onSwitch(activeId);
    }

    tabs.forEach(function (t, idx) {
      t.addEventListener('click', function () {
        activate(t.dataset.tab, true);
      });
      t.addEventListener('keydown', function (ev) {
        var nextIdx = null;
        if (ev.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (ev.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') nextIdx = 0;
        else if (ev.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx !== null) {
          ev.preventDefault();
          tabs[nextIdx].focus();
          activate(tabs[nextIdx].dataset.tab, true);
        }
      });
    });

    var hashTab = (typeof window !== 'undefined' && window.location.hash) ? window.location.hash.replace('#', '') : '';
    activate(hashTab || 'roadmap', false);

    return { activate: activate };
  }

  var api = {
    MODULES: MODULES,
    LABS: LABS,
    setupTabs: setupTabs
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LinuxLab = root.LinuxLab || {};
    root.LinuxLab.Nav = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
