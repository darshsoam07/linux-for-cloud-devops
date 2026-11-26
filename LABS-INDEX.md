# Hands-On Labs Index

All 15 labs under [`labs/`](labs/README.md) are designed for **safe execution in disposable Linux environments** (Ubuntu VM, Windows WSL2, VirtualBox, or ephemeral Docker containers). Never practice disk, permission, or service-disabling exercises on production hosts.

---

## Lab Curriculum Matrix

| Lab | Directory | Difficulty | Linked Module(s) | Core Outcome |
|---|---|---|---|---|
| **00** | [`00-Environment-Setup`](labs/00-Environment-Setup/README.md) | Beginner | All | Provision a safe Ubuntu VM, WSL2 distro, or Docker sandbox |
| **01** | [`01-Linux-Command-Basics`](labs/01-Linux-Command-Basics/README.md) | Beginner | `01`, `02`, `04`, `05` | Collect system inventory, test `PATH`, build text-processing pipelines |
| **02** | [`02-Filesystem`](labs/02-Filesystem/README.md) | Beginner | `03` | Inspect `/proc`/`/sys`/`/dev`, trace inodes, create hard vs symbolic links |
| **03** | [`03-Permissions`](labs/03-Permissions/README.md) | Intermediate | `06` | Apply `chmod`, `umask`, SGID shared dirs, and POSIX ACLs (`setfacl`/`getfacl`) |
| **04** | [`04-Users-and-Groups`](labs/04-Users-and-Groups/README.md) | Intermediate | `07` | Provision test accounts, append groups safely (`-aG`), test least-privilege `sudo` |
| **05** | [`05-Process-Management`](labs/05-Process-Management/README.md) | Intermediate | `08` | Inspect process trees, send `SIGTERM` vs `SIGKILL`, observe parent/child reaping |
| **06** | [`06-System-Monitoring`](labs/06-System-Monitoring/README.md) | Intermediate | `09` | Capture baseline `vmstat`/`free`/`df`/`iostat` metrics under controlled load |
| **07** | [`07-Networking`](labs/07-Networking/README.md) | Intermediate | `10` | Trace `ip addr`/`route`, test DNS with `getent`/`dig`, inspect `ss -tulpn`, probe HTTP |
| **08** | [`08-Systemd-and-Logs`](labs/08-Systemd-and-Logs/README.md) | Intermediate | `11` | Build a harmless `systemd` service unit (VM/systemd WSL2), query `journalctl`, verify restart |
| **09** | [`09-Bash-Scripting`](labs/09-Bash-Scripting/README.md) | Intermediate | `12` | Write and validate an idempotent disk/service health script with `set -Eeuo pipefail` & `trap` |
| **10** | [`10-Cron-Automation`](labs/10-Cron-Automation/README.md) | Intermediate | `13` | Schedule an absolute-path job with `flock` locking, verify logs, and clean up crontab |
| **11** | [`11-Linux-Security`](labs/11-Linux-Security/README.md) | Advanced | `14` | Audit listening ports, SSH key permissions, `ufw` dry-run rules, and MAC status |
| **12** | [`12-Docker-Linux-Fundamentals`](labs/12-Docker-Linux-Fundamentals/README.md) | Advanced | `15` | Run non-root containers, verify persistent volumes, inspect PID/network namespaces & cgroups |
| **13** | [`13-Production-Troubleshooting`](labs/13-Production-Troubleshooting/README.md) | Advanced | `16` | Diagnose staged disk/inode/deleted-file/permission/port-conflict faults safely |
| **14** | [`14-Capstone`](labs/14-Capstone/README.md) | Advanced | `01`–`17` | End-to-end production incident simulation: triage, fix, verify, and write blameless RCA |

---

## Mandatory Lab Safety Rules

- **Verify before changing state:** Always run read-only inspection (`ls`, `df`, `stat`, `systemctl status`, `ss`) before modifying files, permissions, or services.
- **Destructive commands require isolation:** Never test `rm -rf`, `mkfs`, `dd`, `fdisk`, `parted`, `iptables -F`, `chmod -R`, `chown -R`, or `systemctl disable` outside a disposable lab directory or VM.
- **Always execute the Cleanup section:** Remove temporary users, cron jobs, test directories, and containers when finished.
