(function (root) {
  'use strict';

  var QUESTIONS = [
    {
      id: 'q01',
      category: 'Fundamental Knowledge',
      module: '01',
      q: 'What is the main difference between the Linux kernel and a Linux distribution?',
      options: [
        'The kernel is only the graphical interface; a distribution is the command line.',
        'The kernel manages hardware, CPU, memory, and syscalls; a distribution bundles the kernel with userland utilities, libraries, init, and a package manager.',
        'Every distribution writes its own incompatible Linux kernel from scratch.',
        'The shell and the kernel are identical terms for PID 1.'
      ],
      answer: 1,
      whyRight: 'Distributions combine the Linux kernel with GNU/musl userland, systemd/init, and tooling like apt or dnf.',
      whyWrong: 'GUI/CLI are user-space programs, distributions share Linux kernel interfaces, and bash/systemd are user-space.',
      doc: '../01-Linux-Fundamentals/README.md'
    },
    {
      id: 'q02',
      category: 'Fundamental Knowledge',
      module: '02',
      q: 'Why does the Linux boot process load initramfs before mounting the real root filesystem?',
      options: [
        'To compile user C programs during every reboot.',
        'To hold early kernel modules (NVMe, LVM, RAID, LUKS) needed to unlock and mount the real / disk.',
        'To replace GRUB2 permanently on disk.',
        'To start Nginx before the kernel loads.'
      ],
      answer: 1,
      whyRight: 'initramfs provides drivers and userspace helpers in RAM before the real root filesystem is accessible.',
      whyWrong: 'Nothing compiles at boot, GRUB loads initramfs, and application daemons start only after systemd launches.',
      doc: '../02-Linux-Architecture-and-Boot-Process/README.md'
    },
    {
      id: 'q03',
      category: 'Command Recognition',
      module: '03',
      q: 'A host reports "No space left on device" while df -h shows 45% free. Which command checks whether file metadata slots ran out?',
      options: ['du -sh /', 'df -i', 'lsblk -f', 'free -h'],
      answer: 1,
      whyRight: 'df -i reports inode counts and IUse% per mounted filesystem.',
      whyWrong: 'du sums visible file bytes, lsblk lists block devices, and free reports RAM/swap.',
      doc: '../03-Linux-Filesystem-and-FHS/README.md'
    },
    {
      id: 'q04',
      category: 'Command Recognition',
      module: '04',
      q: 'What does running grep ERROR app.log > app.log do in Bash?',
      options: [
        'Safely removes non-ERROR lines from app.log.',
        'Appends matching lines to the end of app.log.',
        'Truncates app.log to 0 bytes before grep reads it, wiping the file.',
        'Sends errors to stderr only.'
      ],
      answer: 2,
      whyRight: 'The shell opens and truncates the > target file BEFORE executing grep, leaving empty input.',
      whyWrong: '>> appends, > overwrites immediately, and stderr uses 2>.',
      doc: '../04-Linux-Commands-and-Text-Processing/README.md'
    },
    {
      id: 'q05',
      category: 'Fundamental Knowledge',
      module: '06',
      q: 'What symbolic 9-character mode corresponds to octal 754?',
      options: ['rwxr-xr-xr--', 'rwxr-xr--', 'rwxrw-r--', 'rw-r-xr--'],
      answer: 1,
      whyRight: '7 = rwx (4+2+1), 5 = r-x (4+1), 4 = r-- (4) -> 9-character string rwxr-xr--.',
      whyWrong: 'rwxr-xr-xr-- has 12 characters (invalid), 6 = rw-, and 744 has group r--.',
      doc: '../06-File-Permissions-and-ACL/README.md'
    },
    {
      id: 'q06',
      category: 'Scenario-Based Problem Solving',
      module: '06',
      q: 'File /srv/app/cfg.yml has mode 004 owned by alice:devs. Can alice read it?',
      options: [
        'Yes, because others have r--.',
        'Yes, because alice owns the file.',
        'No — because alice matches the Owner (u) UID, kernel stops at owner bits (---).',
        'Only if umask is 0022.'
      ],
      answer: 2,
      whyRight: 'Kernel DAC stops at the first matching identity class: owner UID matches, owner bits are ---, so EACCES is returned.',
      whyWrong: 'Kernel never falls through to group/other when owner UID matches; umask affects only new file creation.',
      doc: '../06-File-Permissions-and-ACL/README.md'
    },
    {
      id: 'q07',
      category: 'Command Recognition',
      module: '07',
      q: 'Why must you pass -a with -G (usermod -aG docker alice) instead of usermod -G docker alice?',
      options: [
        '-a encrypts /etc/shadow automatically.',
        'Without -a (--append), -G replaces all supplementary groups, stripping groups like sudo or wheel.',
        '-G without -a deletes the user home directory.',
        'usermod -G creates a duplicate UID.'
      ],
      answer: 1,
      whyRight: '-a appends to existing supplementary memberships rather than overwriting the list.',
      whyWrong: 'usermod -G does not touch /etc/shadow encryption, home directory deletion (-r in userdel), or UID duplication.',
      doc: '../07-Linux-Users-and-Groups/README.md'
    },
    {
      id: 'q08',
      category: 'Output Interpretation',
      module: '08',
      q: 'ps shows a child process in state Z (<defunct>). What is the correct interpretation?',
      options: [
        'It is consuming 100% CPU and requires kill -9 on its PID.',
        'It already exited and freed memory; its parent has not called wait() yet.',
        'It is waiting on a hung NFS mount in uninterruptible sleep.',
        'It is stopped via Ctrl+Z.'
      ],
      answer: 1,
      whyRight: 'Z means Zombie: already dead, holding only an exit-status slot until the parent calls wait().',
      whyWrong: 'kill -9 cannot kill an already-dead zombie; D is uninterruptible I/O sleep; T is stopped.',
      doc: '../08-Process-Management/README.md'
    },
    {
      id: 'q09',
      category: 'Output Interpretation',
      module: '09',
      q: 'free -h shows total 15Gi, used 6.2Gi, free 740Mi, buff/cache 8.6Gi, available 9.0Gi. Is the server out of RAM?',
      options: [
        'Yes — free is below 1 GiB so the OOM killer is imminent.',
        'No — Linux uses spare RAM for reclaimable page cache; available is 9.0Gi.',
        'Yes — buff/cache can never be reclaimed without rebooting.',
        'Only if swap is 0B.'
      ],
      answer: 1,
      whyRight: 'Linux reclaims clean page cache automatically when apps allocate memory, so available (9.0Gi) reflects true headroom.',
      whyWrong: 'Low free is normal on healthy Linux hosts; page cache is designed to be reclaimed dynamically.',
      doc: '../09-Memory-CPU-and-Performance/README.md'
    },
    {
      id: 'q10',
      category: 'Troubleshooting',
      module: '10',
      q: 'dig resolves app.internal to 10.0.2.15, yet curl times out while ss -tulpn on the target shows 127.0.0.1:8080. Which two distinct issues could explain failures?',
      options: [
        'Timeout points to SG/firewall/route drop; binding to 127.0.0.1 causes Connection Refused once packets arrive.',
        'Both prove DNS is broken.',
        'Running ping -c 1 fixes 127.0.0.1 bindings.',
        'systemctl daemon-reload opens firewall ports.'
      ],
      answer: 0,
      whyRight: 'Timeouts mean packets are dropped in transit (SG/NACL/firewall/route); loopback 127.0.0.1 bindings send TCP RST (refused) to external hosts.',
      whyWrong: 'dig already proved DNS resolution; ping and daemon-reload do not open sockets or firewalls.',
      doc: '../10-Linux-Networking-and-DNS/README.md'
    },
    {
      id: 'q11',
      category: 'Cloud & DevOps',
      module: '11',
      q: 'An engineer runs sudo systemctl start api-server and verifies HTTP 200, yet after an EC2 reboot api-server is down. Why?',
      options: [
        'systemctl start starts runtime only; systemctl enable was missed.',
        'journalctl deleted the binary.',
        'Linux removes systemd units on every reboot.',
        'nginx -t disabled the service.'
      ],
      answer: 0,
      whyRight: 'start runs immediately without creating boot target symlinks; enable (or enable --now) persists across reboots.',
      whyWrong: 'journalctl and nginx -t do not remove units or disable services.',
      doc: '../11-Services-Logs-and-System-Administration/README.md'
    },
    {
      id: 'q12',
      category: 'Cloud & DevOps',
      module: '12',
      q: 'In a Bash CI script with set -Eeuo pipefail, what happens when curl -fsSL https://bad.invalid | grep ok fails at curl?',
      options: [
        'The script silently continues with exit code 0.',
        'pipefail propagates curl\'s non-zero exit code and -e aborts the script.',
        'grep turns curl\'s exit code into 0.',
        'Only set -u catches pipeline failures.'
      ],
      answer: 1,
      whyRight: 'set -o pipefail returns the rightmost non-zero status in the pipeline so -e triggers exit.',
      whyWrong: 'Without pipefail the pipeline would return grep\'s status; -u only checks unset variables.',
      doc: '../12-Bash-and-Shell-Scripting/README.md'
    },
    {
      id: 'q13',
      category: 'Scenario-Based Problem Solving',
      module: '13',
      q: 'A script runs cleanly over SSH but fails in cron with "aws: command not found". What is the primary cause?',
      options: [
        'cron runs with a minimal non-interactive PATH (often /usr/bin:/bin) without ~/.bashrc.',
        'cron converts scripts to Windows CRLF.',
        'cron ignores exit code 0.',
        'flock disables /usr/local/bin.'
      ],
      answer: 0,
      whyRight: 'crond omits user interactive shell startup files and custom PATH directories like /usr/local/bin.',
      whyWrong: 'cron does not rewrite line endings, and flock only manages lock files.',
      doc: '../13-Cron-and-Automation/README.md'
    },
    {
      id: 'q14',
      category: 'Cloud & DevOps',
      module: '14',
      q: 'Why does AWS recommend enforcing IMDSv2 (HttpTokens=required) on EC2 Linux instances?',
      options: [
        'It replaces SSH keys with passwords.',
        'It requires a PUT session token, protecting IAM instance role credentials from simple GET-based SSRF attacks.',
        'It disables Security Groups automatically.',
        'It exposes /etc/shadow over HTTP.'
      ],
      answer: 1,
      whyRight: 'IMDSv2 mitigates SSRF credential theft by requiring a PUT request with a TTL header to obtain a session token.',
      whyWrong: 'IMDSv2 does not alter SSH auth, disable Security Groups, or serve OS files.',
      doc: '../14-Linux-Security/README.md'
    },
    {
      id: 'q15',
      category: 'Cloud & DevOps',
      module: '15',
      q: 'A container exits with ExitCode 137 and OOMKilled=true while the Linux host still has 10 GiB free RAM. Why?',
      options: [
        'Docker containers use separate guest kernels.',
        'The container breached its cgroup memory limit (memory.max), so the kernel killed only tasks inside that cgroup.',
        'overlay2 image layers ran out of inodes.',
        'SIGTERM always returns 137.'
      ],
      answer: 1,
      whyRight: 'cgroups enforce container memory ceilings independently of host free RAM; exceeding memory.max triggers cgroup OOM SIGKILL (128+9 = 137).',
      whyWrong: 'Containers share the host kernel, and SIGTERM produces exit 143 (128+15).',
      doc: '../15-Linux-and-Docker-Containers/README.md'
    },
    {
      id: 'q16',
      category: 'Troubleshooting',
      module: '16',
      q: 'An engineer ran rm /var/log/app.log while the app was running, yet df -h stays at 100%. What command finds the pinned space?',
      options: ['chmod -R 755 /var/log', 'sudo lsof +L1', 'systemctl disable rsyslog', 'cat /etc/fstab'],
      answer: 1,
      whyRight: 'lsof +L1 lists open file descriptors whose link count dropped below 1 (deleted-but-open files).',
      whyWrong: 'chmod/disable/fstab do not inspect unlinked open file descriptors held by processes.',
      doc: '../16-Linux-Troubleshooting/README.md'
    }
  ];

  function gradeQuiz(answersMap, questionsList) {
    var qs = questionsList || QUESTIONS;
    var total = qs.length;
    var answered = 0;
    var correct = 0;
    var details = qs.map(function (q) {
      var picked = answersMap[q.id];
      var hasPicked = picked !== undefined && picked !== null && picked !== '';
      if (hasPicked) answered++;
      var isCorrect = hasPicked && Number(picked) === q.answer;
      if (isCorrect) correct++;
      return {
        id: q.id,
        answered: hasPicked,
        correct: isCorrect,
        expected: q.answer,
        whyRight: q.whyRight,
        whyWrong: q.whyWrong,
        doc: q.doc
      };
    });
    return {
      total: total,
      answered: answered,
      correct: correct,
      percent: total > 0 ? Math.round((correct / total) * 100) : 0,
      details: details
    };
  }

  function render(onScoreSaved) {
    var catFilter = document.getElementById('quizCatFilter');
    var modFilter = document.getElementById('quizModFilter');
    var listEl = document.getElementById('quizList');
    var gradeBtn = document.getElementById('gradeQuizBtn');
    var summaryEl = document.getElementById('quizSummary');
    if (!listEl) return;

    var selectedAnswers = {};

    function getFiltered() {
      var c = catFilter ? catFilter.value : 'all';
      var m = modFilter ? modFilter.value : 'all';
      return QUESTIONS.filter(function (q) {
        return (c === 'all' || q.category === c) && (m === 'all' || q.module === m);
      });
    }

    function draw() {
      var filtered = getFiltered();
      listEl.innerHTML = '';
      if (filtered.length === 0) {
        listEl.innerHTML = '<p>No questions match the selected filter.</p>';
        return;
      }
      filtered.forEach(function (q, idx) {
        var card = document.createElement('div');
        card.className = 'quiz-card';
        card.id = 'card-' + q.id;
        card.innerHTML =
          '<div class="mod-head"><span class="badge">' + q.category + '</span><span class="badge">Module ' + q.module + '</span></div>' +
          '<p><strong>' + (idx + 1) + '. ' + q.q + '</strong></p>';

        var optsWrap = document.createElement('div');
        optsWrap.className = 'quiz-options';
        q.options.forEach(function (optText, oi) {
          var lab = document.createElement('label');
          lab.className = 'quiz-option';
          var radio = document.createElement('input');
          radio.type = 'radio';
          radio.name = 'quiz_' + q.id;
          radio.value = String(oi);
          if (selectedAnswers[q.id] === oi) radio.checked = true;
          radio.addEventListener('change', function () {
            selectedAnswers[q.id] = oi;
          });
          lab.appendChild(radio);
          lab.appendChild(document.createTextNode(optText));
          optsWrap.appendChild(lab);
        });
        card.appendChild(optsWrap);

        var fb = document.createElement('div');
        fb.id = 'fb-' + q.id;
        card.appendChild(fb);
        listEl.appendChild(card);
      });
    }

    if (catFilter) catFilter.addEventListener('change', draw);
    if (modFilter) modFilter.addEventListener('change', draw);

    if (gradeBtn && summaryEl) {
      gradeBtn.addEventListener('click', function () {
        var visible = getFiltered();
        var result = gradeQuiz(selectedAnswers, visible);
        result.details.forEach(function (d) {
          var fb = document.getElementById('fb-' + d.id);
          if (!fb) return;
          if (!d.answered) {
            fb.className = 'callout callout-warn';
            fb.innerHTML = '<strong>Unanswered.</strong> Select an option to test yourself. <a href="' + d.doc + '">Review Module</a>';
          } else {
            fb.className = 'callout ' + (d.correct ? 'callout-ok' : 'callout-danger');
            fb.innerHTML =
              '<strong>' + (d.correct ? 'Correct!' : 'Review:') + '</strong> ' + d.whyRight +
              '<br><em>Why other options are wrong:</em> ' + d.whyWrong +
              ' (<a href="' + d.doc + '">Open Module Guide</a>)';
          }
        });
        summaryEl.className = 'callout ' + (result.correct === result.total ? 'callout-ok' : 'callout');
        summaryEl.textContent = 'Scored ' + result.correct + ' / ' + result.total + ' (' + result.percent + '%). Answered: ' + result.answered + '/' + result.total + '.';
        if (typeof onScoreSaved === 'function') {
          onScoreSaved(result.details);
        }
      });
    }

    draw();
  }

  var api = {
    QUESTIONS: QUESTIONS,
    gradeQuiz: gradeQuiz,
    render: render
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.LinuxLab = root.LinuxLab || {};
    root.LinuxLab.Quizzes = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
