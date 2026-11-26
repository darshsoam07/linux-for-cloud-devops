# Module Map

Complete curriculum roadmap for **Linux for Cloud & DevOps**, detailing learning objectives, prerequisites, difficulty tiers, interactive simulators, and hands-on labs across all 18 modules.

| # | Module | Difficulty | Prerequisites | Learning Objectives & Core Focus | Interactive Tool | Linked Lab |
|---:|---|---|---|---|---|---|
| 01 | [Linux Fundamentals](01-Linux-Fundamentals/README.md) | Beginner | None | Distinguish kernel vs distribution, shell vs user space, `PATH`, environment variables, cloud VM/container OS footprints | Distro & Command Anatomy | [Lab 00](labs/00-Environment-Setup/README.md), [Lab 01](labs/01-Linux-Command-Basics/README.md) |
| 02 | [Linux Architecture & Boot Process](02-Linux-Architecture-and-Boot-Process/README.md) | Beginner | Module 01 | Trace system calls, BIOS/UEFI, GRUB2, `initramfs`, `systemd` PID 1 targets, `cloud-init`, and boot diagnostics | Kernel/User Space & Boot Explorer | [Lab 01](labs/01-Linux-Command-Basics/README.md) |
| 03 | [Linux Filesystem & FHS](03-Linux-Filesystem-and-FHS/README.md) | Beginner | Module 01 | Navigate FHS, inspect inodes and dentries, compare hard vs symbolic links, use `/proc`/`/sys`/`/dev`, manage mounts and EBS growth, edit safely with Nano/Vim | Filesystem Tree & Path Lab | [Lab 02](labs/02-Filesystem/README.md) |
| 04 | [Linux Commands & Text Processing](04-Linux-Commands-and-Text-Processing/README.md) | Beginner | Modules 01, 03 | Perform file ops, search with `find` and `grep`, filter/transform streams (`cut`, `sort`, `uniq`, `wc`, `awk`, `sed`), compose pipes and redirections | Command Lookup & Pipeline Lab | [Lab 01](labs/01-Linux-Command-Basics/README.md) |
| 05 | [Linux Basics Rapid Revision](05-Linux-Basics-Rapid-Revision/README.md) | Beginner | Modules 01–04 | Apply a decision-oriented CLI checklist, run a 60-second host health inspection, and recognize command lookup precedence | Rapid Revision Quiz | [Lab 01](labs/01-Linux-Command-Basics/README.md) |
| 06 | [File Permissions & ACL](06-File-Permissions-and-ACL/README.md) | Intermediate | Modules 03, 04 | Compute octal/symbolic `chmod`, `chown`/`chgrp`, `umask` defaults, SUID/SGID/sticky semantics, POSIX ACLs (`getfacl`/`setfacl`), and container/SSH permission fixes | Permission, Special Bits, `umask` & ACL Calculator | [Lab 03](labs/03-Permissions/README.md) |
| 07 | [Linux Users & Groups](07-Linux-Users-and-Groups/README.md) | Intermediate | Module 06 | Map UID/GID across `/etc/passwd`, `/etc/shadow`, `/etc/group`, use `getent`, manage accounts safely (`usermod -aG`), and scope `sudo` via `visudo` | Identity & Privilege Quiz | [Lab 04](labs/04-Users-and-Groups/README.md) |
| 08 | [Process Management](08-Process-Management/README.md) | Intermediate | Modules 02, 07 | Trace `fork()`/`exec()`, PID/PPID trees, process states (`R/S/D/Z/T`), `SIGTERM` vs `SIGKILL`, shell job control, niceness, and container PID 1 signal reaping | Process Lifecycle & Signal Simulator | [Lab 05](labs/05-Process-Management/README.md) |
| 09 | [Memory, CPU & Performance](09-Memory-CPU-and-Performance/README.md) | Intermediate | Module 08 | Interpret load average vs CPU cores, page cache vs `available` RAM, swap, OOM killer events, `vmstat`/`iostat`, and cloud CPU steal (`%st`) | CPU & Memory Triage Tree | [Lab 06](labs/06-System-Monitoring/README.md) |
| 10 | [Linux Networking & DNS](10-Linux-Networking-and-DNS/README.md) | Intermediate | Modules 01, 08 | Inspect `ip addr`/`link`/`route`, `ss`/`lsof`, trace DNS (`getent`/`dig`), diagnose TCP handshakes, calculate IPv4 CIDR subnets, harden SSH, separate Cloud SGs from host firewalls | Network, DNS, CIDR & TCP Explorer | [Lab 07](labs/07-Networking/README.md) |
| 11 | [Services, Logs & System Administration](11-Services-Logs-and-System-Administration/README.md) | Intermediate | Modules 02, 09, 10 | Manage `systemctl` (`start` vs `enable`), query `journalctl`, configure `logrotate`, validate Nginx/Apache services, and operate `apt`/`dnf`/`zypper` | `systemd` & `journalctl` Simulator | [Lab 08](labs/08-Systemd-and-Logs/README.md) |
| 12 | [Bash & Shell Scripting](12-Bash-and-Shell-Scripting/README.md) | Intermediate | Modules 04, 06, 08 | Write defensive scripts with `set -Eeuo pipefail`, safe quoting, parameter expansion, loops/conditionals, `trap`/`mktemp`, exit codes, and CI/CD reliability | Bash Quoting & Exit-Code Lab | [Lab 09](labs/09-Bash-Scripting/README.md) |
| 13 | [Cron & Automation](13-Cron-and-Automation/README.md) | Intermediate | Modules 11, 12 | Build 5-field `crontab` schedules, handle minimal cron `PATH`/env, prevent overlaps with `flock`, compare `systemd` timers, and monitor scheduled failures | Cron Expression Builder | [Lab 10](labs/10-Cron-Automation/README.md) |
| 14 | [Linux Security](14-Linux-Security/README.md) | Advanced | Modules 06, 07, 10, 11 | Apply least privilege, SSH hardening, host firewalls (`ufw`/`firewalld`/`nftables`), SELinux/AppArmor MAC inspection, patching, audit logs, and cloud metadata protection | SSH & Firewall Reasoning Explorer | [Lab 11](labs/11-Linux-Security/README.md) |
| 15 | [Linux & Docker Containers](15-Linux-and-Docker-Containers/README.md) | Advanced | Modules 08, 09, 10, 14 | Explain Linux namespaces, cgroups v1/v2, `overlay2` layers, Docker CLI, bridge/veth networking, volumes vs bind mounts, and Kubernetes node primitives | Container Isolation & Mount Explorer | [Lab 12](labs/12-Docker-Linux-Fundamentals/README.md) |
| 16 | [Linux Troubleshooting](16-Linux-Troubleshooting/README.md) | Advanced | Modules 01–15 | Execute evidence-first SRE triage across CPU, memory/OOM, disk/inode/deleted-open-file leaks, DNS/port failures, boot issues, and container crashes | Interactive Diagnostic Decision Trees | [Lab 13](labs/13-Production-Troubleshooting/README.md) |
| 17 | [Linux Interview Questions](17-Linux-Interview-Questions/README.md) | All Levels | Modules 01–16 | Master 17 technical domains from Beginner to SRE Incident scenarios with verified answers, commands, caveats, misconceptions, and follow-ups | Categorized Interview Quiz | [Lab 14 Capstone](labs/14-Capstone/README.md) |
| 18 | [Linux Command Cheat Sheet](18-Linux-Command-Cheat-Sheet/README.md) | All Levels | Any | Navigate task-grouped operational commands, distribution equivalents, privilege requirements, and high-risk operation safeguards | Platform Reference & Quizzes | All Labs (`00`–`14`) |

---

## Learning Stages

| Stage | Modules | Labs | Target Competency |
|---|---|---|---|
| **1. Foundations** | `01`–`05` | Labs `00`–`02` | Navigate Linux confidently, inspect `/proc` and inodes, build text-processing pipelines |
| **2. Identity & Processes** | `06`–`08` | Labs `03`–`05` | Enforce least privilege, manage users/sudo, inspect and signal processes safely |
| **3. Operations & Networking** | `09`–`11` | Labs `06`–`08` | Diagnose CPU/RAM/I/O, trace DNS/TCP paths, operate `systemd` and `journalctl` |
| **4. Automation** | `12`–`13` | Labs `09`–`10` | Author reliable Bash scripts and observable, lock-protected scheduled automation |
| **5. Security, Containers & SRE** | `14`–`16` | Labs `11`–`13` | Harden hosts, understand container kernel primitives, lead evidence-first triage |
| **6. Synthesis & Assessment** | `17`–`18` | Lab `14` Capstone | Explain internals clearly in interviews and execute calm incident recovery |
