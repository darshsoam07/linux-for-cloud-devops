# Visual Asset Index

Catalog of all original SVG visual assets under `assets/`, mapped to their modules and learning objectives.

---

## 1. Module Concept Diagrams (`assets/diagrams/`)

| Asset | Module | Visual Concept Taught | Caption Summary |
|---|---|---|---|
| [`01-visual.svg`](assets/diagrams/01-visual.svg) | [Module 01](01-Linux-Fundamentals/README.md) | User space, GNU/POSIX userland, syscall ABI, kernel subsystems & distribution families | Linux architecture layers and distribution ecosystem |
| [`02-visual.svg`](assets/diagrams/02-visual.svg) | [Module 02](02-Linux-Architecture-and-Boot-Process/README.md) | BIOS/UEFI firmware, GRUB2, kernel + `initramfs`, `systemd` PID 1, `cloud-init` & failure clues | End-to-end Linux boot sequence and stage diagnostics |
| [`03-visual.svg`](assets/diagrams/03-visual.svg) | [Module 03](03-Linux-Filesystem-and-FHS/README.md) | FHS `/` tree, virtual filesystems (`/proc`, `/sys`, `/dev`), `/etc/fstab` mounts & inode hard/symlink model | Linux filesystem hierarchy and inode pointer architecture |
| [`04-visual.svg`](assets/diagrams/04-visual.svg) | [Module 04](04-Linux-Commands-and-Text-Processing/README.md) | Shell parsing, lookup order (`alias` -> `builtin` -> `$PATH`), FD `0/1/2` streams & Unix pipes | Shell lookup precedence, stream redirection, and pipeline flow |
| [`05-visual.svg`](assets/diagrams/05-visual.svg) | [Module 05](05-Linux-Basics-Rapid-Revision/README.md) | Decision-oriented command families across host, storage, performance, network, logs & triage | Rapid revision command families with read-only vs privileged tags |
| [`06-visual.svg`](assets/diagrams/06-visual.svg) | [Module 06](06-File-Permissions-and-ACL/README.md) | 12-bit permission model (SUID/SGID/sticky + `rwx`), `umask` defaults & kernel ACL check order | Mode bit matrix, file vs directory semantics, and POSIX access evaluation |
| [`07-visual.svg`](assets/diagrams/07-visual.svg) | [Module 07](07-Linux-Users-and-Groups/README.md) | `/etc/passwd`, `/etc/shadow`, `/etc/group`, `getent` NSS lookup & PAM authentication vs `sudo` authorization | Linux identity databases, UID/GID mapping, and `sudo` boundaries |
| [`08-visual.svg`](assets/diagrams/08-visual.svg) | [Module 08](08-Process-Management/README.md) | `fork()`/`execve()`, states (`R/S/D/T/Z`), `SIGTERM` vs `SIGKILL`, zombie reaping & container PID 1 | Linux process lifecycle state machine and signal behavior |
| [`09-visual.svg`](assets/diagrams/09-visual.svg) | [Module 09](09-Memory-CPU-and-Performance/README.md) | Load average vs CPU cores, `%wa`/`%st`, RAM page cache vs `available`, swap thrashing & OOM killer | CPU, virtual memory, page cache, swap, and block I/O triage model |
| [`10-visual.svg`](assets/diagrams/10-visual.svg) | [Module 10](10-Linux-Networking-and-DNS/README.md) | DNS lookup, routing/ARP, Cloud SG/NACL, host firewall, TCP handshake, `ss -tulpn` & CIDR | Layer-by-layer network request flow separating DNS, route, firewall, and TCP |
| [`11-visual.svg`](assets/diagrams/11-visual.svg) | [Module 11](11-Services-Logs-and-System-Administration/README.md) | `systemd` service states, `start` vs `enable`, unit file anatomy, `journalctl`, `logrotate` & distros | `systemd` unit lifecycle, dependency ordering, and log pipeline |
| [`12-visual.svg`](assets/diagrams/12-visual.svg) | [Module 12](12-Bash-and-Shell-Scripting/README.md) | Shebang, `set -Eeuo pipefail`, quoting/expansion order, exit codes & `trap` cleanup patterns | Defensive Bash execution pipeline and CI/CD reliability |
| [`13-visual.svg`](assets/diagrams/13-visual.svg) | [Module 13](13-Cron-and-Automation/README.md) | 5-field `crontab` syntax, minimal `crond` environment pitfalls, `flock` locks & `systemd` timers | Cron fields, minimal `PATH` traps, overlap locking, and timer alternatives |
| [`14-visual.svg`](assets/diagrams/14-visual.svg) | [Module 14](14-Linux-Security/README.md) | Concentric security layers (Cloud SG, host firewall, SSH, `sudo`, DAC, SELinux/AppArmor, audit) & IMDSv2 | Defense-in-depth Linux hardening and lockout-safe practices |
| [`15-visual.svg`](assets/diagrams/15-visual.svg) | [Module 15](15-Linux-and-Docker-Containers/README.md) | Hypervisor VM vs shared-kernel containers (namespaces, cgroups v1/v2, `overlay2`, `veth`, mounts) | Container kernel primitives, image layers, and Kubernetes pods |
| [`16-visual.svg`](assets/diagrams/16-visual.svg) | [Module 16](16-Linux-Troubleshooting/README.md) | Evidence-first SRE triage across CPU, RAM/OOM, disk/inode, network/DNS & service/container lanes | Non-destructive incident triage workflow and blameless RCA checklist |
| [`17-visual.svg`](assets/diagrams/17-visual.svg) | [Module 17](17-Linux-Interview-Questions/README.md) | 4-pillar senior interview framework + 17-domain coverage clusters and common pitfalls | Structured technical scenario answering framework and domain map |
| [`18-visual.svg`](assets/diagrams/18-visual.svg) | [Module 18](18-Linux-Command-Cheat-Sheet/README.md) | Task-grouped command selection matrix paired with explicit safety & destructive risk tags | Visual command category selector and pre-execution risk map |

---

## 2. Supporting Illustrations & Annotated Terminal Anatomy

| Asset | Directory | Purpose & Linked Documentation |
|---|---|---|
| [`learning-roadmap-overview.svg`](assets/illustrations/learning-roadmap-overview.svg) | `assets/illustrations/` | 6-stage curriculum roadmap embedded in [`README.md`](README.md) |
| [`cloud-devops-linux-stack.svg`](assets/illustrations/cloud-devops-linux-stack.svg) | `assets/illustrations/` | Cloud VM (EC2/EBS/SG/cloud-init) vs Container Host stack embedded in [Module 01](01-Linux-Fundamentals/README.md) and [Module 15](15-Linux-and-Docker-Containers/README.md) |
| [`ls-la-inode-anatomy.svg`](assets/terminal/ls-la-inode-anatomy.svg) | `assets/terminal/` | Illustrative column-by-column breakdown of `ls -li` embedded in [Module 03](03-Linux-Filesystem-and-FHS/README.md) and [Module 06](06-File-Permissions-and-ACL/README.md) |
| [`vmstat-free-anatomy.svg`](assets/terminal/vmstat-free-anatomy.svg) | `assets/terminal/` | Illustrative column breakdown of `free -h` and `vmstat 1` embedded in [Module 09](09-Memory-CPU-and-Performance/README.md) |
| [`ss-ip-dns-anatomy.svg`](assets/terminal/ss-ip-dns-anatomy.svg) | `assets/terminal/` | Illustrative breakdown of `ss -tulpn` and `ip route` embedded in [Module 10](10-Linux-Networking-and-DNS/README.md) |
| [`assets/screenshots/README.md`](assets/screenshots/README.md) | `assets/screenshots/` | Non-fabrication and secret-redaction policy for captures |
