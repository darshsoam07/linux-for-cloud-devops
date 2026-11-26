# Module 05: Linux Basics Rapid Revision

**Difficulty:** Beginner | **Estimated Study Time:** ~30–45 minutes *(estimate)* | **Interactive:** [Foundation Rapid Quiz](../interactive/index.html#quizzes) | **Linked Lab:** [Lab 01 — Linux Command Basics](../labs/01-Linux-Command-Basics/README.md)

---

## Learning Objectives

By the end of this revision checkpoint, you will be able to:

1. Map common operational questions directly to safe, read-only Linux inspection commands.
2. Execute a structured **60-second server triage drill** without blindly mutating system state.
3. Recall core distinctions across kernel vs distro, inodes vs filenames, and streams `0/1/2`.

## Prerequisites

- [Modules 01–04](../MODULE-MAP.md). *(Use this module as a high-signal checkpoint rather than re-reading introductory chapters.)*

---

## 1. Decision-Oriented Revision Matrix

| Operational Question | Go-To Command(s) | Key Field / Check to Inspect | Safety Tier |
|---|---|---|---|
| *Which kernel & OS am I on?* | `uname -a`, `cat /etc/os-release` | Arch (`x86_64`/`aarch64`), `PRETTY_NAME` | Read-only |
| *Who am I & what groups do I hold?* | `id`, `whoami` | `uid`, `sudo`/`wheel` membership | Read-only |
| *Why isn't a command found?* | `command -v CMD`, `printenv PATH` | Directories in `$PATH`, execute bit | Read-only |
| *Is disk capacity or inodes full?* | `df -hT`, `df -i`, `du -xhd1 /var` | `Use%`, `IUse%`, top consumer dirs | Read-only |
| *Is RAM or swap under pressure?* | `free -h`, `vmstat 1 5` | `available` (not just `free`), `si/so` | Read-only |
| *What is running & using CPU?* | `uptime`, `ps aux --sort=-%cpu \| head` | Load avg vs `nproc`, `%CPU`, `STAT` | Read-only |
| *What is listening & how does traffic route?* | `ip addr`, `ip route`, `ss -tulpn` | `0.0.0.0` vs `127.0.0.1`, default GW | Read-only (`sudo` for `ss -p`) |
| *Did a service fail & why?* | `systemctl --failed`, `journalctl -p err -b` | Exit status, error timestamp | Read-only (`sudo` if restricted) |

---

## 2. Visual Revision Map

![Rapid revision decision-oriented Linux command families](../assets/diagrams/05-visual.svg)

*Figure: Six essential read-only command families for rapid server orientation and triage.*

```mermaid
flowchart LR
    Q["Alert: Service Degraded"] --> OS["1. Host & Load: uname -a / uptime"]
    OS --> DISK["2. Disk & Inodes: df -hT / df -i"]
    DISK --> MEM["3. Memory & CPU: free -h / ps"]
    MEM --> NET["4. Ports & Net: ss -tulpn / ip route"]
    NET --> LOG["5. Services & Logs: systemctl / journalctl"]
```

---

## 3. The 60-Second Server Health Drill

When SSHing onto an unfamiliar Linux server during an incident, run these **non-destructive read-only commands** in order before touching any file or restarting any unit:

```bash
# Step 1: Identity & load context (Normal user)
uname -a && cat /etc/os-release && id && uptime

# Step 2: Storage & memory headroom (Normal user)
df -hT && df -i && free -h

# Step 3: Service health & socket state (May require sudo for full logs/process names)
sudo systemctl --failed
sudo ss -tulpn
sudo journalctl -p err -b -n 30 --no-pager
```

> **Rule of thumb:** Never conclude cause from a single command. Low `free` RAM with high `available` is normal cache; failed `ping` does not prove TCP 443 is down; `df -h` at 60% does not rule out `df -i` at 100%.

---

## 4. Core Concept Distinctions (Fast Recall)

1. **Kernel vs Shell vs Distro:** Kernel schedules hardware; shell interprets user commands; distribution packages both with `apt`/`dnf`/`zypper` and `systemd`.
2. **BIOS vs UEFI + `initramfs`:** Firmware loads GRUB2 → kernel + `initramfs` (temporary driver root) → `switch_root` → `systemd` PID 1.
3. **Hard Link vs Symlink:** Hard link shares the same inode inside one filesystem; symlink holds a path string in a new inode and breaks if the target moves.
4. **Streams & Redirection:** `0` stdin, `1` stdout, `2` stderr; `> file 2>&1` redirects both; `sort` must precede `uniq -c`; never overwrite a file you are simultaneously reading (`grep x f > f`).

---

## 5. Distribution Quick Switcher

| Task | Ubuntu / Debian | RHEL / Rocky / AlmaLinux |
|---|---|---|
| Package install | `sudo apt update && sudo apt install PKG` | `sudo dnf install PKG` |
| System logs file | `/var/log/syslog`, `/var/log/auth.log` | `/var/log/messages`, `/var/log/secure` |
| Host firewall | `sudo ufw status` | `sudo firewall-cmd --list-all` |
| MAC framework | AppArmor (`aa-status`) | SELinux (`sestatus` / `getenforce`) |

---

## 6. Rapid Self-Check Drill

Explain each item from memory before advancing to Intermediate Modules `06`–`11`:
1. Why can `df -i` show `100%` while `df -h` shows `40%`?
2. What does `> out.log 2>&1` do vs `2> err.log`?
3. Why does `sudo ss -tulpn` show process names when unprivileged `ss -tulpn` hides them for other users?
4. In `free -h`, why is `available` far more actionable than `free`?

*(Answers: 1. Exhausted inodes from many tiny files; 2. Combines stdout+stderr vs separates stderr; 3. Reading other users' `/proc/<pid>/fd` requires root/`CAP_SYS_PTRACE`; 4. Linux reclaims `buff/cache` automatically when apps allocate RAM.)*

---

## 7. Official Technical References

- Linux man-pages Index: https://man7.org/linux/man-pages/
- GNU Coreutils Manual: https://www.gnu.org/software/coreutils/manual/

---

## 8. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 04: Commands & Text Processing](../04-Linux-Commands-and-Text-Processing/README.md) | [Module Map](../MODULE-MAP.md) | [Foundation Quiz](../interactive/index.html#quizzes) | [Lab 01](../labs/01-Linux-Command-Basics/README.md) | [Module 06: File Permissions & ACL →](../06-File-Permissions-and-ACL/README.md) |
