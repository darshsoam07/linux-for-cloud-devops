# Module 17: Linux Interview Questions

**Difficulty:** All Levels (Beginner → Senior SRE) | **Estimated Study Time:** ~120 minutes *(estimate)* | **Interactive:** [Categorized Interview Quiz](../interactive/index.html#quizzes) | **Linked Lab:** [Lab 14 — Capstone Incident Simulation](../labs/14-Capstone/README.md)

---

## Learning Objectives

By studying this module, you will be able to:

1. Deliver crisp, technically accurate answers across **all 17 Linux, Cloud, DevOps, and SRE domains**.
2. Structure scenario responses around the 4-pillar method: **Kernel/Internal Concept → Read-Only Diagnostic Commands → Output Interpretation → Risk & Safe Mitigation**.
3. Identify and avoid classic interview misconceptions (e.g., `free` vs `available`, containers vs VMs, Security Groups vs host firewalls).

## Visual Answering Framework

![4-pillar interview diagnosis framework and 17-domain coverage map](../assets/diagrams/17-visual.svg)

*Figure: Senior technical answering structure and cross-domain Linux/SRE competency map.*

---

## Quick Domain Index

1. [Linux Fundamentals](#1-linux-fundamentals) · 2. [Architecture & Boot](#2-architecture--boot-process) · 3. [Filesystem & Storage](#3-filesystem--storage) · 4. [Commands & Text Processing](#4-commands--text-processing) · 5. [Permissions & ACLs](#5-permissions--acls) · 6. [Users, Groups & sudo](#6-users-groups--sudo) · 7. [Process Management](#7-process-management) · 8. [Memory, CPU & Performance](#8-memory-cpu--performance) · 9. [Networking & DNS](#9-networking--dns) · 10. [Services & Logs](#10-services--logs) · 11. [Bash & Shell Scripting](#11-bash--shell-scripting) · 12. [Cron & Automation](#12-cron--automation) · 13. [Linux Security](#13-linux-security) · 14. [Docker & Containers](#14-docker--containers) · 15. [Troubleshooting](#15-troubleshooting) · 16. [AWS Linux Administration](#16-aws-linux-administration) · 17. [DevOps & SRE Production Scenarios](#17-devops--sre-production-scenarios)

---

## 1. Linux Fundamentals

### Q1. What is the difference between Linux (the kernel), a shell, and a Linux distribution? *(Beginner)*
- **Answer:** The **Linux kernel** manages CPU scheduling, memory, filesystems, networking, and hardware in privileged kernel space. A **shell** (`bash`, `sh`) is a user-space command interpreter that parses commands and calls `fork`/`exec`. A **Linux distribution** (Ubuntu, RHEL, Alpine) packages the Linux kernel together with a C library (`glibc`/`musl`), userland tools, init system (`systemd`), and package manager (`apt`/`dnf`/`apk`).
- **Command Check:** `uname -a` (kernel) vs `cat /etc/os-release` (distribution) vs `echo "$SHELL"` (user shell).
- **Common Misconception:** Thinking `uname -r` prints the Ubuntu/RHEL OS version — it prints only the kernel release.
- **Follow-up:** How does a user-space command like `ls` read a directory if it cannot access disk sectors directly? *(Through `glibc` wrappers invoking kernel system calls like `openat` / `getdents64`.)*

### Q2. How does `$PATH` work, and why do scripts often fail with `command not found` in automation? *(Beginner)*
- **Answer:** `$PATH` is a colon-separated directory list searched left-to-right for commands without slashes. Automated runners and `cron` launch non-login shells with minimal `$PATH` (often `/usr/bin:/bin`), omitting `/usr/local/bin` or `~/.local/bin`.
- **Command Check:** `printenv PATH` and `command -v tool`.
- **Common Misconception:** Assuming `~/.bashrc` runs for every script or cron execution.
- **Follow-up:** Why should `.` (current directory) never be placed first in `$PATH`? *(Prevents trojan binaries in shared directories like `/tmp` from shadowing `ls` or `sudo`.)*

---

## 2. Architecture & Boot Process

### Q3. Explain the Linux boot process from power-on to login prompt. *(Beginner–Intermediate)*
- **Answer:** (1) **Firmware (BIOS/UEFI)** initializes hardware and reads MBR or GPT/EFI System Partition (`/boot/efi`); (2) **Bootloader (GRUB2)** loads the compressed kernel (`vmlinuz`) and **`initramfs`** into RAM with boot arguments; (3) **Kernel** initializes drivers, unpacks `initramfs`, loads storage/NVMe/LVM/LUKS modules, mounts real `/` read-only, and runs `switch_root`; (4) **`systemd` (PID 1)** mounts `/etc/fstab`, starts dependencies/network/`cloud-init`, and reaches `multi-user.target` or `graphical.target`.
- **Command Check:** `ps -p 1 -o pid,comm,args`, `systemd-analyze`, `journalctl -b`.
- **Common Misconception:** Thinking the kernel immediately mounts `/` from disk without `initramfs`.
- **Follow-up:** What happens at boot if `/etc/fstab` references a disconnected secondary cloud disk without `nofail`? *(`local-fs.target` fails and drops the VM to `emergency.target`, blocking SSH.)*

### Q4. What is PID 1, and why is it special compared to other processes? *(Beginner–Intermediate)*
- **Answer:** PID 1 is the first user-space process started by the kernel (`systemd` on standard Linux hosts; your app entrypoint inside containers). It starts system services, becomes the adoptive parent of orphaned processes, and is responsible for reaping zombies via `wait()`. On Linux, PID 1 also ignores default signal-termination actions (`SIGTERM`/`SIGINT`) unless it explicitly registers a signal handler!
- **Follow-up:** Why does a shell-form Dockerfile `CMD python app.py` cause slow container shutdowns? *(`/bin/sh -c` becomes PID 1 and often fails to forward `SIGTERM` to `python`.)*

---

## 3. Filesystem & Storage

### Q5. What is an inode, and what happens to filenames and data when you delete a file? *(Beginner)*
- **Answer:** An inode is a filesystem metadata structure storing file type, permissions, UID/GID, size, timestamps, hard-link count (`nlink`), and pointers to data blocks — **not** the filename (filenames live in directory entries). `rm` unlinks the filename and decrements `nlink`; the kernel frees data blocks only when `nlink == 0` **and** zero running processes still hold an open file descriptor to that inode.
- **Command Check:** `ls -li`, `stat file`, `df -i`.
- **Common Misconception:** Believing an inode holds the file's name or path.
- **Follow-up:** How can a server run out of space when `df -h` says 40% is free? *(Inode exhaustion shown by `df -i`, or deleted-open files shown by `sudo lsof +L1`.)*

### Q6. Compare hard links vs symbolic (soft) links. *(Beginner)*
- **Answer:** A **hard link** (`ln a b`) creates a second directory entry pointing directly to the **same inode** inside the same filesystem; deleting `a` keeps `b` fully readable (`nlink` goes 2 → 1). A **symbolic link** (`ln -s target link`) gets its **own inode** containing a path string, works across filesystems and directories, and becomes a **dangling link** if `target` moves or is deleted.
- **Command Check:** `ls -li` and `readlink -f link`.
- **Follow-up:** If a symlink shows `lrwxrwxrwx`, can anyone overwrite the target? *(No — symlink permissions are ignored; permissions on the target file and its parent directories govern access.)*

### Q7. How do `df` and `du` differ? *(Beginner)*
- **Answer:** `df` (`df -hT`) reads filesystem superblock counters per mount point (fast, sees deleted-open space and reserved blocks). `du` (`du -xhd1 /var`) walks visible directory trees summing file allocations (misses deleted-open FDs and files hidden beneath another mount point).

---

## 4. Commands & Text Processing

### Q8. How do `find` and `grep` differ, and how do you make `sort | uniq -c` work reliably? *(Beginner)*
- **Answer:** `find` searches filesystem metadata (names, sizes, types, timestamps), while `grep` searches text lines inside streams or files. `uniq` removes only **adjacent** duplicates, so you must always `sort` first (`awk '{print $1}' log | sort | uniq -c | sort -rn`).
- **Common Misconception:** Running `grep pattern file > file`, which truncates `file` to zero bytes before `grep` reads it.
- **Follow-up:** Why pass `-print` before `-delete` in `find`? *(Preview exact matching paths before irreversible deletion.)*

---

## 5. Permissions & ACLs

### Q9. Explain `755`, `644`, `600`, `umask`, and POSIX ACLs. *(Intermediate)*
- **Answer:** Numeric bits sum `r=4`, `w=2`, `x=1` across owner (`u`), group (`g`), and others (`o`): `755` (`rwxr-xr-x`, executables/dirs), `644` (`rw-r--r--`, standard non-secret files), `600` (`rw-------`, SSH private keys/secrets). **`umask`** clears bits from default creation modes (`0666` files, `0777` dirs): `umask 0022` produces `0644` files / `0755` dirs. **ACLs** (`setfacl`/`getfacl`) allow per-user/per-group grants capped by the ACL **`mask`**.
- **Common Misconception:** Assuming `754` is `rwxr-xr-xr--` (that's 12 chars — `754` is `rwxr-xr--`) or believing `chmod 777` is an acceptable fix.
- **Follow-up:** Why does `Permission denied` persist on `/srv/app/cfg.yml` (`-rw-r--r--`)? *(A parent directory lacks `+x` traversal permission; trace with `namei -l /srv/app/cfg.yml`.)*

### Q10. Contrast SUID, SGID, and the Sticky Bit. *(Intermediate)*
- **Answer:** **SUID (`4000`)** executes a binary with the file owner's EUID (e.g., `/usr/bin/passwd`); ignored on `#!` shell scripts. **SGID (`2000`)** on directories makes newly created files inherit the directory's owning group (`chmod 2770 team/`). **Sticky bit (`1000`)** on shared directories (`/tmp` = `1777`) permits file creation while restricting delete/rename to the file owner, directory owner, or root.

---

## 6. Users, Groups & Sudo

### Q11. Explain UID/GID, `/etc/passwd` vs `/etc/shadow`, primary vs supplementary groups, `usermod -aG`, and `visudo`. *(Intermediate)*
- **Answer:** The kernel enforces access using numeric UID/GID; `/etc/passwd` maps names to UIDs/primary GIDs/shells (world-readable), while `/etc/shadow` isolates salted password hashes (`root`/`shadow`-only). Users have one **primary group** (default for new files) and multiple **supplementary groups**. Always use **`usermod -aG`** (`--append`) — omitting `-a` overwrites existing groups like `sudo`/`wheel`. Always edit sudoers via **`visudo`** so syntax validation prevents locking admins out.
- **Follow-up:** Why prefer `getent passwd alice` over `grep alice /etc/passwd`? *(`getent` checks NSS backends like LDAP/SSSD as well as local files.)*

---

## 7. Process Management

### Q12. Compare `SIGTERM` vs `SIGKILL`, `pgrep` vs `ps | grep`, and explain Zombie (`Z`) vs Uninterruptible (`D`) processes. *(Intermediate)*
- **Answer:** `SIGTERM (15)` lets apps catch the signal and shut down cleanly; `SIGKILL (9)` terminates immediately at the kernel without cleanup. Use `pgrep` to find PIDs without matching the grep process itself. A **Zombie (`Z`)** has already terminated and awaits parent `wait()` (cannot be `kill -9`'d; signal/fix its `PPID`). A **`D`-state** process is stuck inside kernel I/O (e.g., hung NFS) and ignores signals until I/O resolves.

---

## 8. Memory, CPU & Performance

### Q13. Explain load average, why low `free` RAM is normal, swap thrashing, and how you diagnose high CPU vs high I/O wait. *(Intermediate–Advanced)*
- **Answer:** Linux **load average** measures runnable (`R`) **plus** uninterruptible I/O (`D`) tasks over 1/5/15 minutes — normalize against `nproc`. In `free -h`, Linux caches files in `buff/cache`, which is reclaimable; evaluate **`available`**, not `free`. Occasional swap allocation is harmless, whereas sustained `si`/`so` in `vmstat 1` proves RAM thrashing. High load with high `r` and `%us`/`%sy` = CPU saturation; high load with high `b`, `%wa`, and `iostat` `await` = storage I/O bottleneck; high `%st` = cloud hypervisor CPU steal.
- **Follow-up:** Where do you look after an unexpected process termination to check if the OOM killer struck? *(`sudo dmesg -T | grep -i oom` or `docker inspect --format '{{.State.OOMKilled}}'`.)*

---

## 9. Networking & DNS

### Q14. Explain IP/subnet/gateway/DNS, `ss -tulpn`, why `ping` can fail when HTTPS works, and how to debug DNS failures. *(Intermediate)*
- **Answer:** An **IP/CIDR** identifies host and local subnet (`/24` = 256 IPs); packets outside the subnet go via the default **gateway** (`ip route`); **DNS** resolves hostnames to IPs (`/etc/hosts` → `/etc/resolv.conf`). `ss -tulpn` lists listening TCP/UDP sockets (`0.0.0.0` vs loopback `127.0.0.1`). ICMP `ping` may be filtered by firewalls while TCP 443 succeeds, so test TCP/HTTP directly with `curl -Iv`. Debug DNS by comparing `getent hosts` (NSS) vs `dig @8.8.8.8` (direct resolver), `/etc/resolv.conf`, and UDP/TCP 53 reachability.

---

## 10. Services & Logs

### Q15. Contrast `systemctl start` vs `enable`, explain `journalctl` triage, and compare package managers (`apt`, `dnf`, `zypper`). *(Intermediate)*
- **Answer:** `start` launches a service right now; `enable` wires boot symlinks (`enable --now` does both). Query logs with `journalctl -u SERVICE -b -p err --no-pager` and configure `logrotate` so `/var/log` cannot fill disk. Ubuntu/Debian use `apt` (`apache2`), RHEL/Rocky use `dnf` (`httpd`), SUSE uses `zypper`.
- **Follow-up:** After editing `/etc/systemd/system/app.service`, why didn't `systemctl restart app` pick up changes? *(Forgot `sudo systemctl daemon-reload`.)*

---

## 11. Bash & Shell Scripting

### Q16. Explain `#!/usr/bin/env bash`, `set -Eeuo pipefail`, `"$@"` vs `"$*"`, and idempotency. *(Intermediate)*
- **Answer:** `#!/usr/bin/env bash` finds `bash` in `$PATH` (crucial on Ubuntu where `/bin/sh` is `dash`). `set -Eeuo pipefail` exits on unhandled errors, propagates `ERR` traps, rejects unset variables, and fails pipelines if any stage fails. `"$@"` expands args as separate quoted strings preserving spaces; `"$*"` joins into one string. Idempotent scripts yield the same safe state if re-run (`mkdir -p`, check-before-create).

---

## 12. Cron & Automation

### Q17. Why do scripts pass manually yet fail in `cron`, and how do you avoid overlapping cron runs? *(Intermediate)*
- **Answer:** `cron` runs non-interactively with minimal `$PATH` (`/usr/bin:/bin`), `/bin/sh`, host timezone, and special `%` newline parsing in crontabs. Fix with absolute paths, explicit `PATH=`, `>> log 2>&1`, and `flock -n /run/job.lock` to stop overlapping executions (or use `systemd` timers).

---

## 13. Linux Security

### Q18. Contrast DAC vs MAC (SELinux/AppArmor), explain least privilege, and describe lockout-safe SSH/firewall changes. *(Advanced)*
- **Answer:** DAC checks owner/group/other bits; MAC (SELinux labels / AppArmor profiles) enforces kernel policy restricting even `root` services. Never permanently disable MAC or flush firewalls (`iptables -F`) to debug! Before modifying SSH or firewall rules: keep an active session open, run `sudo sshd -t`, allow SSH before `ufw enable`, and verify a second session before closing the first.

---

## 14. Docker & Containers

### Q19. How do containers differ from VMs, what are namespaces/cgroups/`overlay2`, and how do you debug a crashing container? *(Advanced)*
- **Answer:** Containers share the host Linux kernel using **namespaces** (`pid`, `net`, `mnt`, `uts`, `ipc`, `user`) for isolation, **cgroups** for CPU/RAM/PID limits, and **`overlay2`** (read-only image layers + ephemeral writable layer). VMs run separate guest kernels on a hypervisor. Debug crash loops with `docker ps -a`, `docker logs --tail 100`, `docker inspect` (check `ExitCode` `137` vs `1` & `OOMKilled`), and host checks (`df -hT /var/lib/docker`, bind-mount UIDs).

---

## 15. Troubleshooting

### Q20. What is the difference between disk capacity exhaustion (`df -h`) and inode exhaustion (`df -i`), and what evidence do you gather before restarting a service? *(Intermediate–Advanced)*
- **Answer:** Capacity exhaustion fills data blocks (`df -h`); inode exhaustion consumes all file metadata slots from millions of tiny files (`df -i`) while GBs of blocks stay free. Before restarting a broken service, capture `systemctl status`, `journalctl -u UNIT -n 200`, `ss -tulpn`, `df -hT`, `df -i`, `free -h`, and `dmesg` OOM messages so evidence isn't erased.

---

## 16. AWS Linux Administration

### Q21. How do you extend an expanded AWS EBS volume online, enforce IMDSv2, and distinguish Security Groups from guest firewalls? *(Advanced)*
- **Answer:** After enlarging EBS in AWS: (1) check `lsblk`; (2) `sudo growpart /dev/nvme0n1 1`; (3) `sudo resize2fs /dev/nvme0n1p1` (ext4) or `sudo xfs_growfs -d /` (XFS mountpoint). Enforce **IMDSv2** (`HttpTokens=required`) so SSRF cannot steal IAM role creds via simple GETs. Cloud Security Groups filter outside the VM (stateful); Linux firewalls (`ufw`/`nftables`) filter inside the guest — both must permit required ports.
- **Follow-up:** How do you diagnose an EC2 instance whose SSH port fails and 1/2 status checks fail? *(Check EC2 Serial Console / System Log for GRUB/`initramfs`/`fstab` emergency mode; attach root EBS to a rescue instance if needed.)*

---

## 17. DevOps & SRE Production Scenarios

### Scenario A: Web service is `active (running)` locally, yet users cannot connect. What do you check and in what order?
1. **Local socket & binding:** `sudo ss -tulpn` — verify it listens on `0.0.0.0:PORT` (not `127.0.0.1:PORT`).
2. **Local endpoint health:** `curl -Iv http://127.0.0.1:PORT` — confirm app responds cleanly (not 502/503).
3. **Host firewall:** `sudo ufw status` / `sudo firewall-cmd --list-all`.
4. **Cloud network path:** AWS Security Group inbound rules, Subnet NACL (ephemeral ports!), route table, load balancer target health check.
5. **Client DNS:** `getent hosts` / `dig` to confirm DNS points to the expected load balancer or host IP.

### Scenario B: A server's root filesystem (`/`) is 100% full. How do you identify and fix the cause safely?
1. Run `df -hT` and `df -i` to confirm block vs inode exhaustion.
2. Run `sudo du -xhd1 /` and drill down (`-x` avoids crossing mount points).
3. Run `sudo lsof +L1` to detect deleted files still pinned open by running PIDs.
4. Inspect `/var/log`, `journalctl --disk-usage`, and `/var/lib/docker` (`docker system df`).
5. **Safe Action:** Never run `rm -rf` blindly; rotate/archive/truncate verified junk logs, reload any process pinning deleted-open files, or cleanly expand EBS/storage, then verify `df -hT` recovers and add `logrotate`/alerts.

### Scenario C: A deployment script works manually in SSH, but fails every time under `cron`. Why?
1. Compare interactive environment vs cron's minimal environment (`env -i HOME="$HOME" PATH=/usr/bin:/bin /bin/sh -c /path/to/script.sh`).
2. Check `$PATH` omissions (`/usr/local/bin`), `/bin/sh` (`dash`) vs `#!/usr/bin/env bash`, relative file paths (cron starts in `$HOME`), missing exported env vars, or unescaped `%` in crontab lines.
3. Add explicit `PATH`, absolute paths, `flock -n` overlap lock, and `>> /var/log/job.log 2>&1`.

### Scenario D: A Kubernetes Pod / Docker container repeatedly crash-loops (`Exit 137` or `Exit 1`). Which logs and host metrics do you inspect?
1. Run `docker ps -a` / `kubectl describe pod`, `docker logs --previous` / `kubectl logs --previous`, and `docker inspect` (`ExitCode`, `OOMKilled`).
2. If `Exit 137` + `OOMKilled=true`: inspect container cgroup `memory.max` vs app memory (`-Xmx` / worker concurrency) and `sudo dmesg -T | grep -i oom`.
3. If `Exit 1` / permission error: check host disk (`df -hT`, `df -i` on `/var/lib/docker`), bind-mount UID/GID mismatch, SELinux context, or missing env/config secrets.

---

## Official Technical References

- Linux man-pages Index: https://man7.org/linux/man-pages/
- Linux Kernel Documentation: https://docs.kernel.org/
- systemd Manual Pages: https://www.freedesktop.org/software/systemd/man/latest/
- Docker & Kubernetes Documentation: https://docs.docker.com/ · https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
- AWS EC2 Documentation: https://docs.aws.amazon.com/

---

## Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 16: Linux Troubleshooting](../16-Linux-Troubleshooting/README.md) | [Module Map](../MODULE-MAP.md) | [Categorized Interview Quiz](../interactive/index.html#quizzes) | [Lab 14 Capstone](../labs/14-Capstone/README.md) | [Module 18: Command Cheat Sheet →](../18-Linux-Command-Cheat-Sheet/README.md) |
