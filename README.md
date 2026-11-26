# Linux for Cloud & DevOps

A visual-first, interactive, hands-on Linux engineering curriculum built for **beginner-to-intermediate learners**, **Cloud Engineers**, **DevOps Engineers**, **SREs**, and **System Administrators**. Understand not just *what* a Linux command outputs, but *why* it behaves that way inside the kernel and user space, *when* to apply it, and *how* to diagnose real production failures safely.

> **Core Learning Loop:** Read & Visualize → Inspect Internals → Run Safely in Isolated Labs → Analyze Output → Break & Troubleshoot → Test Knowledge → Explain in Interviews.

![Linux for Cloud and DevOps 6-stage learning roadmap](assets/illustrations/learning-roadmap-overview.svg)

*Figure: Six-stage progression from Linux foundations to Cloud, Docker, SRE troubleshooting, and interviews.*

---

## Quick Navigation

| Resource | Purpose | Location |
|---|---|---|
| **Interactive Learning Platform** | Offline HTML/CSS/JS simulators, calculators, decision trees & quizzes | [`interactive/index.html`](interactive/index.html) |
| **18-Module Curriculum** | Core guides from fundamentals to operational command cheat sheet | [`MODULE-MAP.md`](MODULE-MAP.md) & [Roadmap below](#18-module-roadmap) |
| **Hands-On Labs (15 Labs)** | Safe, reproducible terminal exercises + Capstone incident simulation | [`LABS-INDEX.md`](LABS-INDEX.md) & [`labs/README.md`](labs/README.md) |
| **Visual Learning Index** | Catalog of all 23 local SVG diagrams & visual objectives | [`VISUAL-INDEX.md`](VISUAL-INDEX.md) & [`VISUAL-LEARNING.md`](VISUAL-LEARNING.md) |
| **Interview Prep System** | 17-domain answered Q&A bank (Beginner → SRE Incident) + quiz | [`17-Linux-Interview-Questions/README.md`](17-Linux-Interview-Questions/README.md) |
| **Operational Cheat Sheet** | Task-grouped command reference with privilege & risk warnings | [`18-Linux-Command-Cheat-Sheet/README.md`](18-Linux-Command-Cheat-Sheet/README.md) |
| **System Architecture** | Technical design choices, offline `file://` design & safety boundaries | [`ARCHITECTURE.md`](ARCHITECTURE.md) |
| **Quality Assurance Report** | Executed validation suite results, tool availability & coverage | [`QUALITY-REPORT.md`](QUALITY-REPORT.md) |

---

## Learning Objectives

By completing all 18 modules and 15 hands-on labs, you will be able to:

1. Explain the boundary between user space, system calls, the Linux kernel, and hardware.
2. Trace system startup from BIOS/UEFI and GRUB2 through `initramfs`, `systemd` PID 1, and `cloud-init`.
3. Navigate the Filesystem Hierarchy Standard (FHS), inspect inodes/links and `/proc`, and safely expand cloud EBS storage.
4. Compose Unix text-processing pipelines (`find`, `grep`, `awk`, `sed`, `sort`, `uniq`) and manage streams `0`/`1`/`2`.
5. Configure least-privilege permissions (`chmod`, `chown`, `umask`, special bits, POSIX ACLs) and diagnose `Permission denied`.
6. Manage Linux users, groups, `/etc/shadow`, `getent`, and narrowly scoped `sudo` rules via `visudo`.
7. Inspect, prioritize, and signal processes (`SIGTERM` vs `SIGKILL`), diagnose CPU/RAM/swap/OOM/I/O bottlenecks, and debug container PID 1 issues.
8. Troubleshoot network failures layer-by-layer across `ip`, DNS (`getent`/`dig`), Cloud Security Groups/NACLs, host firewalls, and TCP sockets (`ss`).
9. Operate `systemd` services and `journalctl`, author strict defensive Bash scripts, and schedule `flock`-protected cron/timer jobs.
10. Harden Linux hosts, explain Docker/Kubernetes isolation (`namespaces`, `cgroups`, `overlay2`), and lead calm evidence-driven SRE incident triage.

---

## Visual Overview

Every module pairs explanations with a dedicated **concept-specific SVG diagram**, **Mermaid flowcharts/state diagrams**, and annotated illustrative terminal field breakdowns:

- **23 Original Local SVGs:** 18 module diagrams in [`assets/diagrams/`](assets/diagrams/01-visual.svg), 2 architectural illustrations in [`assets/illustrations/`](assets/illustrations/learning-roadmap-overview.svg), and 3 annotated illustrative terminal breakdowns in [`assets/terminal/`](assets/terminal/ls-la-inode-anatomy.svg).
- **Accessible & Offline-First:** Every SVG defines `viewBox`, `role="img"`, `aria-labelledby`, `<title>`, and `<desc>` with zero remote dependencies.
- Browse the complete visual catalog in [`VISUAL-INDEX.md`](VISUAL-INDEX.md).

---

## 18-Module Roadmap

| # | Module | Difficulty | Learning Focus | Documentation |
|---:|---|---|---|---|
| 01 | **Linux Fundamentals** | Beginner | Kernel vs distro, shell vs user space, `PATH`, cloud images | [Open Module 01](01-Linux-Fundamentals/README.md) |
| 02 | **Linux Architecture & Boot Process** | Beginner | Syscalls, BIOS/UEFI, GRUB2, `initramfs`, `systemd` targets, `cloud-init` | [Open Module 02](02-Linux-Architecture-and-Boot-Process/README.md) |
| 03 | **Linux Filesystem & FHS** | Beginner | FHS tree, inodes, hard/soft links, `/proc`, mounts, EBS expansion | [Open Module 03](03-Linux-Filesystem-and-FHS/README.md) |
| 04 | **Linux Commands & Text Processing** | Beginner | File ops, `find`, `grep`, `awk`, `sed`, pipes, streams `0/1/2` | [Open Module 04](04-Linux-Commands-and-Text-Processing/README.md) |
| 05 | **Linux Basics Rapid Revision** | Beginner | Decision-oriented CLI checklist & 60-second host triage drill | [Open Module 05](05-Linux-Basics-Rapid-Revision/README.md) |
| 06 | **File Permissions & ACL** | Intermediate | `u/g/o`, `rwx`, octal/symbolic `chmod`, `umask`, SUID/SGID/sticky, ACLs | [Open Module 06](06-File-Permissions-and-ACL/README.md) |
| 07 | **Linux Users & Groups** | Intermediate | UID/GID, `/etc/passwd`, `/etc/shadow`, `getent`, `usermod -aG`, `visudo` | [Open Module 07](07-Linux-Users-and-Groups/README.md) |
| 08 | **Process Management** | Intermediate | PID/PPID, `ps`/`top`, signals (`SIGTERM`/`SIGKILL`), zombies, container PID 1 | [Open Module 08](08-Process-Management/README.md) |
| 09 | **Memory, CPU & Performance** | Intermediate | Load average, page cache vs `available`, swap, OOM killer, `iostat`, `%st` | [Open Module 09](09-Memory-CPU-and-Performance/README.md) |
| 10 | **Linux Networking & DNS** | Intermediate | `ip addr`/`route`, `ss`, DNS (`dig`/`getent`), CIDR, TCP states, SSH, SG vs FW | [Open Module 10](10-Linux-Networking-and-DNS/README.md) |
| 11 | **Services, Logs & Administration** | Intermediate | `systemctl`, `journalctl`, `logrotate`, Nginx/Apache, `apt`/`dnf`/`zypper` | [Open Module 11](11-Services-Logs-and-System-Administration/README.md) |
| 12 | **Bash & Shell Scripting** | Intermediate | `set -Eeuo pipefail`, quoting, traps, functions, CI/CD scripts | [Open Module 12](12-Bash-and-Shell-Scripting/README.md) |
| 13 | **Cron & Automation** | Intermediate | 5-field cron syntax, minimal `PATH`, `flock`, `systemd` timers | [Open Module 13](13-Cron-and-Automation/README.md) |
| 14 | **Linux Security** | Advanced | Least privilege, SSH hardening, `ufw`/`nftables`/`firewalld`, SELinux/AppArmor, IMDSv2 | [Open Module 14](14-Linux-Security/README.md) |
| 15 | **Linux & Docker Containers** | Advanced | Namespaces, cgroups v1/v2, `overlay2`, volumes vs mounts, K8s node primitives | [Open Module 15](15-Linux-and-Docker-Containers/README.md) |
| 16 | **Linux Troubleshooting** | Advanced | Evidence-first SRE triage, disk/inode/deleted-open/DNS/OOM/service runbooks | [Open Module 16](16-Linux-Troubleshooting/README.md) |
| 17 | **Linux Interview Questions** | All Levels | 17-domain answered Q&A bank, misconceptions, follow-ups & scenarios | [Open Module 17](17-Linux-Interview-Questions/README.md) |
| 18 | **Linux Command Cheat Sheet** | All Levels | Task-indexed command matrix, distro equivalents & risk safeguards | [Open Module 18](18-Linux-Command-Cheat-Sheet/README.md) |

---

## Interactive Learning Features

Open [`interactive/index.html`](interactive/index.html) directly in any modern browser — **zero build step, zero backend, zero accounts, zero tracking, zero external APIs**. Progress saves strictly inside your browser's `localStorage` with confirmation-guarded reset and graceful fallback if storage is blocked.

Included interactive modules:
- **18-Module Roadmap & 15-Lab Progress Tracker**
- **Linux Distro Comparator, Command Anatomy & Kernel/User-Space Explorer**
- **Boot Sequence Explorer & Interactive FHS Tree + Path Resolver**
- **Full Permission, Special Bits (`4/2/1`), `umask` & Simplified ACL Mask Calculator**
- **Process Lifecycle (`R/S/D/T/Z`) & Signal Simulator**
- **Networking/DNS/TCP Layer Explorer & IPv4 CIDR / AWS VPC Calculator**
- **`systemd` Unit Lifecycle & `journalctl` Simulator**
- **Bash Quoting, Redirection & `pipefail` Lab + 5-Field Cron Builder**
- **Security Layer Evaluator (Cloud SG, Firewall, SSH Keys, MAC) & Docker Mount Explorer**
- **5 Interactive SRE Diagnostic Decision Trees & Categorized 16-Question Quiz**

*(Browser simulations never execute shell commands on your machine and label simulated outputs clearly.)*

---

## Hands-On Labs

15 structured, step-by-step labs live in [`labs/`](labs/README.md), starting at [`00-Environment-Setup`](labs/00-Environment-Setup/README.md) and culminating in [`14-Capstone`](labs/14-Capstone/README.md).

- **Accessible practice environments:** Local Ubuntu VM, Windows WSL2, VirtualBox/Multipass, or disposable Docker containers — no paid cloud account required.
- **Safety & verification built in:** Every lab documents prerequisites, expected illustrative outputs, verification steps, common errors, cleanup commands, and prominent warnings for destructive operations (`rm`, `mkfs`, `dd`, `fdisk`, `parted`, `iptables`, `chmod -R`, `chown -R`, `systemctl disable`).

---

## Prerequisites & Environment Setup

- **Prerequisites:** Familiarity with opening a terminal; zero prior Linux experience needed for Module 01.
- **Setup Guide:** Follow [`labs/00-Environment-Setup/README.md`](labs/00-Environment-Setup/README.md) before practicing administrative commands.

---

## Contribution Guidelines

Contributions are welcome! Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and run local quality validation (`python scripts/validate_repo.py` and `node scripts/verify_interactive.mjs`) before submitting changes.

---

## Authoritative Technical References

- [Linux man-pages (`man7.org`)](https://man7.org/linux/man-pages/)
- [GNU Manuals (`bash`, `coreutils`, `grep`, `sed`, `gawk`)](https://www.gnu.org/software/)
- [Linux Kernel Documentation (`docs.kernel.org`)](https://docs.kernel.org/)
- [systemd Manual Pages](https://www.freedesktop.org/software/systemd/man/latest/)
- [Ubuntu Server Documentation](https://ubuntu.com/server/docs)
- [Red Hat Enterprise Linux Documentation](https://docs.redhat.com/)
- [AWS EC2 Documentation](https://docs.aws.amazon.com/)
- [Docker Documentation](https://docs.docker.com/)
- [Kubernetes Resource Management Docs](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)

---

## Repository Structure

```text
linux-for-cloud-devops/
├── README.md
├── CONTRIBUTING.md
├── MODULE-MAP.md
├── VISUAL-LEARNING.md
├── VISUAL-INDEX.md
├── LABS-INDEX.md
├── ARCHITECTURE.md
├── PRE_IMPLEMENTATION_AUDIT.md
├── IMPLEMENTATION-LOG.md
├── QUALITY-REPORT.md
├── FINAL-IMPLEMENTATION-REPORT.md
├── 01-Linux-Fundamentals/ ... 18-Linux-Command-Cheat-Sheet/
├── labs/                   # README.md + 00-Environment-Setup ... 14-Capstone
├── assets/
│   ├── diagrams/           # 18 module-specific SVGs (01-visual.svg .. 18-visual.svg)
│   ├── illustrations/      # learning-roadmap-overview.svg, cloud-devops-linux-stack.svg
│   ├── terminal/           # 3 annotated illustrative terminal anatomy SVGs
│   └── screenshots/        # Evidence & secret-redaction policy
├── interactive/            # Offline interactive web platform (index.html + css/js/components/simulations/quizzes)
└── scripts/                # validate_repo.py, verify_interactive.mjs, validate_scripts.sh, package_repo.py
```

---

## License

Original project-owned source code, scripts, documentation, diagrams, examples, and interactive learning materials in this repository are licensed under the **MIT License**. See [`LICENSE`](`LICENSE`) for the complete terms.

Copyright © 2026 **Darsh Soam**.

Third-party components, assets, trademarks, and other materials remain subject to their respective copyright notices and licence terms. The MIT licence in this repository does not relicense material that the project does not own or have authority to license. Where a separate notice applies, follow that notice.

## Developer

**Darsh Soam**

- GitHub: [@darshsoam07](https://github.com/darshsoam07)
- LinkedIn: [Darsh Soam](https://www.linkedin.com/in/darshsoam/)
- Portfolio: [Darsh Soam](https://darshsoam.vercel.app/)

---

*Built to make Linux systems knowledge practical, visual, and useful for Cloud, DevOps, and SRE engineering.*
