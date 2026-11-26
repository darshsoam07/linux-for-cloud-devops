# Module 18: Linux Command Cheat Sheet

**Difficulty:** All Levels (Quick Operational Reference) | **Interactive:** [Interactive Platform Tools & Quizzes](../interactive/index.html) | **Linked Labs:** [All Hands-On Labs (`00`–`14`)](../LABS-INDEX.md)

---

## Visual Command Selection Map

![Task-grouped Linux command category selector and pre-execution safety tiers](../assets/diagrams/18-visual.svg)

*Figure: Operational command domain selection matrix paired with read-only, privileged, and high-risk safeguards.*

---

## Quick Section Jump

[Identity & Host](#1-identity--host-overview) · [Navigation & Files](#2-navigation--files) · [Permissions & ACLs](#3-permissions--acls) · [Users & Sudo](#4-users-groups--sudo) · [Processes & Performance](#5-processes--performance) · [Storage, EBS & Mounts](#6-storage-ebs--mounts) · [Networking & DNS](#7-networking--dns) · [systemd & Logs](#8-systemd--logs) · [Text Processing](#9-text-processing) · [Package Managers](#10-distribution-package-managers) · [Bash & Cron](#11-bash--cron) · [Docker & Containers](#12-docker--containers) · [High-Risk Safeguards](#13-high-risk--destructive-command-warnings)

> **Convention:** `$` indicates standard user commands; `sudo` indicates elevated administrative commands. Check `man COMMAND` and target paths before running state-changing operations.

---

## 1. Identity & Host Overview

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ uname -a` | Kernel version, hostname, CPU architecture (`x86_64`/`aarch64`) | Read-only |
| `$ cat /etc/os-release` | Distribution name & LTS/release version | Read-only |
| `$ hostnamectl` | Hostname, OS, kernel, virtualization (`systemd`) | Read-only |
| `$ whoami` / `$ id` | Current username, UID, GID, and supplementary groups | Read-only |
| `$ uptime` / `$ nproc` | Uptime, 1/5/15m load averages, and CPU core count | Read-only |
| `$ printenv PATH` | Command search path (avoid printing secrets via full `env` in CI logs) | Read-only |

---

## 2. Navigation & Files

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ pwd` / `$ ls -lah` / `$ ls -li` | Working directory, hidden details, and inode numbers | Read-only |
| `$ stat FILE` / `$ file FILE` | Full inode metadata and real file type | Read-only |
| `$ mkdir -p dir/sub` | Create nested directories idempotently | Creates dirs |
| `$ cp -a src dst` / `$ mv old new` | Archive-preserving copy / atomic move or rename | Overwrites `dst` if exists |
| `$ ln target hard` / `$ ln -s /abs/target sym` | Create hard link (same inode) vs symbolic link | Writes link |
| `$ find /var/log -type f -name '*.log' -mtime -7` | Search files safely (preview with `-print` before `-delete`!) | Read-only unless `-delete` |

---

## 3. Permissions & ACLs

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ namei -l /path/to/file` | Show permissions across every parent directory | Read-only |
| `$ chmod 640 file` / `$ chmod 750 script.sh` | Set owner/group/other octal permissions | Modifies mode |
| `$ chmod 2770 shared/` / `$ chmod 1777 tmp/` | Set SGID group inheritance / sticky bit | Modifies mode |
| `$ umask` / `$ umask -S` | Show current default permission mask | Read-only |
| `sudo chown user:group file` | Change file owner and owning group | **Privileged (`sudo`)** |
| `$ getfacl file` / `$ setfacl -m u:alice:r file` | Inspect or assign extended POSIX ACL entries | Reads / edits ACLs |

---

## 4. Users, Groups & Sudo

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ getent passwd USER` / `$ getent group GRP` | Query NSS identity databases (local + LDAP/SSSD) | Read-only |
| `sudo useradd -m -s /bin/bash alice` | Create human user with home directory | **Privileged (`sudo`)** |
| `sudo useradd -r -s /usr/sbin/nologin svc` | Create non-login service account | **Privileged (`sudo`)** |
| `sudo usermod -aG developers alice` | Append supplementary group (**never omit `-a`!**) | **Privileged (`sudo`)** |
| `sudo visudo -f /etc/sudoers.d/role` | Syntax-checked sudoers rule editing | **Privileged (`sudo`)** |
| `$ sudo -l` | List commands allowed by sudo policy for current user | Audit |

---

## 5. Processes & Performance

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ ps -eo pid,ppid,stat,%cpu,%mem,comm --sort=-%cpu` | Snapshot processes, states (`R/S/D/T/Z`), and top CPU | Read-only |
| `$ pstree -p` / `$ pgrep -a nginx` | Parent-child hierarchy / match process PIDs cleanly | Read-only |
| `$ kill -TERM PID` / `$ kill -KILL PID` | Polite `SIGTERM` (15) vs forced `SIGKILL` (9) last resort | Terminates process |
| `$ nice -n 10 cmd` / `sudo renice 10 -p PID` | Run/adjust CPU scheduling priority | Lowers/raises prio |
| `$ free -h` | RAM & swap summary (focus on `available`, not `free`) | Read-only |
| `$ vmstat 1 5` / `$ iostat -xz 1` | Live run queue, I/O wait (`wa`), swap (`si/so`), steal (`st`), disk latency | Read-only |
| `sudo dmesg -T \| grep -i -E 'oom\|killed process'` | Kernel ring buffer OOM killer forensics | **Privileged (`sudo`)** |

---

## 6. Storage, EBS & Mounts

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ df -hT` / `$ df -i` | Filesystem capacity + type / **inode exhaustion check** | Read-only |
| `sudo du -xhd1 /var` | Top-level directory sizes within one filesystem (`-x`) | Read-only (`sudo` for system dirs) |
| `sudo lsof +L1` | Find deleted-but-open files still consuming disk blocks | **Privileged (`sudo`)** |
| `$ lsblk -f` / `sudo blkid` / `$ findmnt --verify` | Block layout, UUIDs, and `/etc/fstab` syntax verification | Read-only / `sudo` |
| `sudo growpart /dev/nvme0n1 1` | Grow cloud partition after EBS volume resize *(note space before `1`)* | **Privileged disk metadata change** |
| `sudo resize2fs /dev/nvme0n1p1` / `sudo xfs_growfs -d /` | Grow `ext4` (partition) or `xfs` (mountpoint) online | **Privileged FS resize** |

---

## 7. Networking & DNS

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ ip -br addr` / `$ ip route` / `$ ip route get 1.1.1.1` | Links, IPs, routing table, and outgoing route lookup | Read-only |
| `sudo ss -tulpn` / `sudo lsof -i :8080` | Listening TCP/UDP sockets, bind IPs (`0.0.0.0` vs `127.0.0.1`), PIDs | **Privileged (`sudo` for all PIDs)** |
| `$ getent hosts host` / `$ dig +short host` | OS NSS DNS lookup vs direct DNS query | Read-only |
| `$ curl -Iv https://example.com` | Probe TCP connect, TLS cert, and HTTP response headers | Read-only |
| `$ ssh -i ~/.ssh/key.pem user@host` / `$ ssh-keygen -t ed25519` | Remote login (`600` key perm) and modern key generation | Remote access |
| `sudo sshd -t` | Validate `/etc/ssh/sshd_config` before reloading SSH | **Privileged (`sudo`)** |
| `sudo ufw status verbose` / `sudo firewall-cmd --list-all` | Inspect host firewall rules (Ubuntu vs RHEL) | **Privileged (`sudo`)** |

---

## 8. systemd & Logs

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ systemctl status UNIT` / `$ systemctl --failed` | Unit runtime & boot status / failed units | Read-only |
| `sudo systemctl start\|stop\|reload\|restart UNIT` | Runtime service control (run `nginx -t` first for Nginx!) | **Privileged (`sudo`)** |
| `sudo systemctl enable --now UNIT` | Enable boot startup AND start immediately | **Privileged (`sudo`)** |
| `sudo systemctl daemon-reload` | Reload edited unit files from `/etc/systemd/system/` | **Privileged (`sudo`)** |
| `sudo journalctl -u UNIT -b -p err --no-pager` | Query current boot errors for one unit | Read-only (`sudo` if restricted) |
| `$ journalctl --disk-usage` | Check binary journal size on disk | Read-only |

---

## 9. Text Processing

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ less file` / `$ head -n 20 file` / `$ tail -n 50 -F log` | Page files or follow rotating logs safely | Read-only |
| `$ grep -rnE 'WARN\|ERR' /var/log` | Recursive extended-regex text search | Read-only |
| `$ awk '{print $1}' log \| sort \| uniq -c \| sort -rn` | Extract field & rank top frequencies | Read-only |
| `$ sed 's/old/new/g' file` | Preview stream substitution (**test before `-i`!**) | Read-only without `-i` |
| `$ cmd > out.log 2>&1` | Combine `stdout` (`1`) and `stderr` (`2`) cleanly | Overwrites `out.log` |

---

## 10. Distribution Package Managers

| Action | Ubuntu / Debian (`apt`) | RHEL / Rocky / AlmaLinux (`dnf`) | SUSE (`zypper`) |
|---|---|---|---|
| Refresh & search | `sudo apt update && apt search PKG` | `sudo dnf search PKG` | `sudo zypper refresh && zypper search PKG` |
| Install package | `sudo apt install PKG` | `sudo dnf install PKG` | `sudo zypper install PKG` |
| Security / list installed | `dpkg -l` | `rpm -qa` | `zypper se -i` |

---

## 11. Bash & Cron

| Command / Pattern | Purpose | Risk Tier |
|---|---|---|
| `#!/usr/bin/env bash` + `set -Eeuo pipefail` | Portable strict Bash error/pipe/unset-var handling | Script standard |
| `$ bash -n script.sh` / `$ shellcheck script.sh` | Static syntax check & linter without executing | Read-only |
| `$ crontab -l` / `$ crontab -e` | Inspect or edit user schedule (**never run `crontab -r` casually**) | Schedule edit |
| `flock -n /run/lock/job.lock /abs/path/job.sh` | Prevent overlapping cron executions | Safe lock |

---

## 12. Docker & Containers

| Command | Purpose | Risk Tier |
|---|---|---|
| `$ docker ps -a` / `$ docker images` / `$ docker system df` | Containers (including exited), images, disk usage | `docker` group / `sudo` |
| `$ docker logs --tail 100 -f NAME` | Inspect container `stdout`/`stderr` | `docker` group / `sudo` |
| `$ docker inspect NAME --format '{{.State.ExitCode}} {{.State.OOMKilled}}'` | Check exit code (`137` OOM vs `1`) and mounts | `docker` group / `sudo` |
| `$ docker exec -it NAME sh` / `$ docker stats --no-stream` | Interactive debug shell / live cgroup CPU & RAM | `docker` group / `sudo` |

---

## 13. High-Risk & Destructive Command Warnings

> **Isolate and verify before ever running any of the operations below:**

| High-Risk Command | Why Dangerous | Required Safeguard |
|---|---|---|
| `rm -rf PATH` | Permanent unlinked deletion; unquoted empty `$VAR/*` destroys `/` | Quote `"$VAR"`, verify path, test matches with `ls` / `find -print` first |
| `mkfs.*` / `dd of=/dev/...` / `fdisk` / `parted` | Immediately formats, overwrites raw blocks, or alters partition tables | Verify exact device with `lsblk -f`; never run outside disposable lab disks |
| `chmod -R` / `chown -R` | Recursively breaks SUID binaries, SSH keys, or OS services if target is wrong | Avoid `777`; check target with `pwd`/`ls` first; prefer `u+rwX,go+rX` |
| `iptables -F` / `ufw enable` (no SSH allow) | Drops all active remote SSH management immediately | Keep active console/recovery access; allow SSH before enabling default-deny |
| `systemctl disable` (`sshd` / network) | Prevents remote login or networking on next boot | Verify unit name twice; never disable management services on headless VMs |
| `usermod -G` (omitting `-a`) | Strips `sudo` / `wheel` membership | Always use `usermod -aG` (`--append`) |

---

## Official Technical References

- Linux man-pages (`man7.org`): https://man7.org/linux/man-pages/
- GNU Coreutils & Bash Manuals: https://www.gnu.org/software/
- systemd Manual Pages: https://www.freedesktop.org/software/systemd/man/latest/

---

## Navigation

| Previous | Overview | Interactive | Labs | Next |
|---|---|---|---|---|
| [← Module 17: Interview Questions](../17-Linux-Interview-Questions/README.md) | [Module Map](../MODULE-MAP.md) | [Interactive Platform](../interactive/index.html) | [Labs Index](../LABS-INDEX.md) | — |
