# Module 01: Linux Fundamentals

**Difficulty:** Beginner | **Estimated Study Time:** ~60–90 minutes *(estimate)* | **Interactive:** [Distro Selector & Command Anatomy](../interactive/index.html#fundamentals) | **Linked Labs:** [Lab 00 — Environment Setup](../labs/00-Environment-Setup/README.md), [Lab 01 — Command Basics](../labs/01-Linux-Command-Basics/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Distinguish the Linux kernel from a Linux distribution, the shell, and user-space utilities.
2. Explain the privilege boundary between user space, system calls, kernel space, and hardware.
3. Inspect host OS identity, kernel release, architecture, and user context safely.
4. Trace how `$PATH` and environment variables control command lookup and child processes.
5. Choose and verify server distributions for Cloud VMs, containers, and CI/CD runners.

## Prerequisites

- Basic familiarity with opening a terminal window. Zero prior Linux experience required.
- Safe practice environment set up via [Lab 00 — Environment Setup](../labs/00-Environment-Setup/README.md).

---

## 1. Introduction & Mental Model

When engineers say "a Linux server," they usually mean a **Linux distribution**: a complete operating system built around the **Linux kernel** plus GNU/POSIX libraries, system utilities, an init system (`systemd` on most server distros), and a package manager.

Think of the stack as an airport control tower:
- **Applications & Shell (User Space):** Passengers and gate agents asking for work to be done. They cannot touch hardware directly.
- **System Call Interface (ABI):** The security checkpoint where requests (`open()`, `read()`, `fork()`, `socket()`) are validated.
- **Linux Kernel (Kernel Space):** Air traffic control — enforces permissions, schedules CPU time, manages virtual memory, and drives storage/network hardware.

---

## 2. Core Concepts

- **Linux Kernel:** Open-source monolithic kernel managing CPU scheduling, memory, Virtual File System (VFS), networking, device drivers, namespaces, and cgroups.
- **GNU / Userland Utilities:** Tools like `ls`, `cp`, `grep`, `awk`, `bash`, and the C library (`glibc` on Ubuntu/RHEL; `musl` + BusyBox on Alpine) that turn kernel primitives into a usable OS.
- **Shell (`bash`, `sh`, `zsh`):** A user-space command interpreter — not the kernel itself. It parses pipelines, expands variables, sets up I/O redirections, and invokes programs.
- **Linux Distribution:** A curated packaging of a kernel, C library, init system, security defaults, and package manager (`apt`, `dnf`, `zypper`, `apk`).
- **Environment Variables vs Shell Variables:** Local variables live only inside the current shell; `export` copies a variable into the environment inherited by child processes. `$PATH` is an ordered, colon-separated list of directories searched for executable commands.

---

## 3. Internal Working / Execution Model

1. You type `uname -a` at a `$` prompt.
2. The shell tokenizes the line, checks aliases/functions/builtins, and scans `$PATH` directories left-to-right (e.g., `/usr/local/bin:/usr/bin:/bin`) for an executable `uname`.
3. The shell calls `fork()` (or `clone()`) and `execve()` via the C library (`glibc`) to launch `/usr/bin/uname` in a child process.
4. Inside user space, `uname` invokes the `uname(2)` system call, trapping briefly into kernel mode to read kernel release strings safely.
5. The kernel writes the metadata back to user space; `uname` writes formatted text to file descriptor `1` (`stdout`) and exits with status `0`.

---

## 4. Visual Explanation

![Linux ecosystem, user space, kernel space, and distribution families](../assets/diagrams/01-visual.svg)

*Figure: Separation between user space, the system call boundary, Linux kernel subsystems, hardware, and major server distribution families.*

```mermaid
flowchart LR
    U["User / Script"] --> SH["Shell (bash / sh)"]
    SH -->|"fork() + execve()"| BIN["User-Space Utility (/usr/bin/...)"]
    BIN -->|"glibc wrapper"| SYS["System Call ABI"]
    SYS -->|"Privilege transition"| KERN["Linux Kernel (CPU, RAM, VFS, Net)"]
    KERN --> HW["Hardware / Cloud VM"]
```

![Cloud VM and Container Host Linux Engineering Stack](../assets/illustrations/cloud-devops-linux-stack.svg)

*Figure: How Linux kernel primitives map directly to Cloud VMs (EC2) and Container/Kubernetes worker nodes.*

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax / Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `uname` | Print kernel & hardware info | `uname -a` (all), `-r` (kernel release), `-m` (arch) | Normal user | Read-only; reports *kernel* version, not distro name |
| `cat /etc/os-release` | Identify Linux distribution | `cat /etc/os-release` | Normal user | Standard systemd/modern OS metadata file; may differ on very old legacy systems |
| `whoami` / `id` | Show effective user & UID/GIDs | `id [USER]` | Normal user | Always check `id` before running administrative actions |
| `hostnamectl` | View/manage host & OS info | `hostnamectl` (read), `sudo hostnamectl set-hostname NAME` | Read: user; Set: `sudo` | Changing hostname affects TLS/cluster identity; read-only without subcommand |
| `uptime` | Show boot duration & load avg | `uptime`, `uptime -p` | Normal user | Load averages require CPU core count (`nproc`) for context |
| `env` / `printenv` | Inspect exported environment | `env`, `printenv PATH` | Normal user | **Caution:** `env` prints secret tokens if exported in CI/CD or shells |
| `which` / `command -v` | Locate command in `$PATH` | `command -v python3`, `type -a ls` | Normal user | Prefer POSIX `command -v` or Bash `type -a` in scripts (`which` behavior varies) |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** matching standard Linux/GNU tool formatting. Exact kernel releases, hostnames, UIDs, and `PATH` directories vary by distribution and machine.

```bash
# 1. Inspect kernel vs distribution identity (Normal user)
$ uname -a
# Illustrative example output:
# Linux web-node-01 6.8.0-45-generic #45-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux

$ cat /etc/os-release
# Illustrative example output:
# PRETTY_NAME="Ubuntu 24.04.1 LTS"
# NAME="Ubuntu"
# VERSION_ID="24.04"
# ID=ubuntu

# 2. Inspect current identity and exported PATH (Normal user)
$ id
# Illustrative example output:
# uid=1000(ubuntu) gid=1000(ubuntu) groups=1000(ubuntu),27(sudo)

$ printenv PATH
# Illustrative example output:
# /usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin

# 3. Demonstrate shell variable vs exported environment variable (Normal user)
$ LOCAL_VAR="only-here"
$ export EXPORTED_VAR="visible-to-children"
$ bash -c 'printf "local=[%s] exported=[%s]\n" "${LOCAL_VAR:-}" "${EXPORTED_VAR:-}"'
# Illustrative example output:
# local=[] exported=[visible-to-children]
```

**Output interpretation:**
- `uname -a` reveals kernel version (`6.8.0-45-generic`) and CPU architecture (`x86_64` vs `aarch64` ARM64), which matters when pulling architecture-matched binaries or container images.
- `/etc/os-release` identifies the userland distro and LTS release cleanly across scripts (`ID=ubuntu`, `ID=rhel`, `ID=alpine`).
- `id` proves both user identity (`uid=1000`) and privileged group membership (`27(sudo)` on Ubuntu; `wheel` on RHEL).

---

## 7. Distribution Differences

| Dimension | Ubuntu / Debian | RHEL / Rocky / AlmaLinux | Alpine Linux (Containers) |
|---|---|---|---|
| **Package Manager** | `apt` / `dpkg` (`.deb`) | `dnf` / `rpm` (`.rpm`) | `apk` (`.apk`) |
| **C Library / Shell** | `glibc` / `dash` (`sh`), `bash` | `glibc` / `bash` | `musl` / BusyBox `ash` (`sh`) |
| **Admin Sudo Group** | `sudo` (GID 27) | `wheel` | Usually rootless or custom `doas`/`sudo` |
| **Default EC2 SSH User** | `ubuntu` (Ubuntu) / `admin` (Debian) | `ec2-user` or `rocky`/`almalinux` | `alpine` (if VM) / `root` in raw image |
| **Init System** | `systemd` | `systemd` | OpenRC (VM) / none in single-proc container |

---

## 8. Cloud, DevOps & SRE Relevance

- **Cloud AMI / Image Selection:** Standardize base images across environments (e.g., Ubuntu LTS or Amazon Linux / RHEL). Mixing `glibc` expectations with `musl`-based Alpine images breaks precompiled binaries linked against `glibc`.
- **Architecture Mismatch (`x86_64` vs `aarch64`):** AWS Graviton and Apple Silicon builds require `aarch64`/`arm64` binaries; always confirm `uname -m` before downloading release artifacts.
- **CI/CD `$PATH` Failures:** Non-login CI runners and `cron` jobs often omit `~/.local/bin` or `/usr/local/bin`. Checking `printenv PATH` and `command -v tool` resolves most "command not found" runner failures.
- **Secret Leakage via `env`:** Never dump full `env` output into public CI/CD build logs when API keys or cloud credentials reside in environment variables.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** A deployment script installed a CLI tool into `/usr/local/bin/deployctl`. When run interactively by an engineer it works, but an automated build runner reports `deployctl: command not found`.

1. **Evidence Check:** Compare interactive `printenv PATH` and `command -v deployctl` against the runner's `printenv PATH` and `ls -l /usr/local/bin/deployctl`.
2. **Root Cause:** The runner launches a non-login shell whose `$PATH` only includes `/usr/bin:/bin`, or `/usr/local/bin/deployctl` lacks execute permission (`x`).
3. **Safe Remediation:** Call `/usr/local/bin/deployctl` by explicit absolute path in automation, or configure `PATH` cleanly in the runner job environment, and verify permissions (`0755` for shared binary).

---

## 10. Hands-on Exercises

Complete [Lab 00 — Environment Setup](../labs/00-Environment-Setup/README.md) and the inventory exercises in [Lab 01 — Linux Command Basics](../labs/01-Linux-Command-Basics/README.md):
1. Record your lab host's kernel release (`uname -r`), architecture (`uname -m`), and OS (`cat /etc/os-release`).
2. Compare `type -a echo`, `type -a ls`, and `command -v bash` to identify shell builtins vs external binaries.
3. Verify local variable vs `export` behavior in a child `bash -c` process.

---

## 11. Interview Questions (With Answers)

1. **What is the difference between the Linux kernel and a Linux distribution?**
   - *Answer:* The kernel is the core privileged OS component handling CPU scheduling, memory, devices, filesystems, and networking. A distribution bundles that kernel with GNU/POSIX libraries, user-space tools, init (`systemd`), configuration defaults, and a package manager (`apt`, `dnf`).
   - *Follow-up:* If two servers run Ubuntu 24.04 and Rocky Linux 9, what differs and what stays consistent? *(Package tooling, paths, MAC defaults differ; POSIX system calls and kernel interfaces remain consistent.)*

2. **Why can't normal user applications write directly to disk sectors?**
   - *Answer:* Applications run in unprivileged user space and must transition through the system call ABI (`open`, `write`) so the kernel enforces permissions, file locking, and filesystem integrity.
   - *Follow-up:* What command lets you observe system calls made by a process? *(`strace`, covered further in Module 02/16.)*

3. **How does `$PATH` work, and why is putting `.` (current directory) at the start of `$PATH` dangerous?**
   - *Answer:* The shell scans `$PATH` directories left-to-right for commands without slashes. Putting `.` first lets a malicious file named `ls` or `sudo` in a shared directory like `/tmp` shadow system binaries.

---

## 12. Knowledge Check

1. **Which file reliably identifies the distribution name and version on modern Linux systems?**
   - A) `/proc/version`  B) `/etc/os-release`  C) `/etc/hostname`  D) `~/.bashrc`
   - **Answer: B.** `/proc/version` shows kernel build info; `/etc/hostname` stores only the hostname; `~/.bashrc` is per-user shell config.

2. **If a variable is created with `ENV_NAME=prod` (without `export`), what happens when a child script reads `$ENV_NAME`?**
   - A) It reads `prod`  B) It sees an empty/unset value  C) The kernel raises a permission error  D) It overwrites `$PATH`
   - **Answer: B.** Unexported shell variables stay local to the current shell process.

---

## 13. Quick Revision

- **Kernel** = hardware/CPU/RAM/VFS/network arbiter; **Distro** = kernel + userland + package/init ecosystem.
- **Shell** runs in user space and searches `$PATH` for external commands.
- Check identity & host safely with `uname -a`, `cat /etc/os-release`, `id`, `uptime`, `printenv PATH`.
- Always distinguish `x86_64` vs `aarch64` and `glibc` vs `musl` when choosing Cloud AMIs and container images.

---

## 14. Official Technical References

- Linux man-pages (`uname(1)`, `os-release(5)`, `environ(7)`): https://man7.org/linux/man-pages/
- GNU Bash Reference Manual: https://www.gnu.org/software/bash/manual/
- Ubuntu Server Documentation: https://ubuntu.com/server/docs
- Red Hat Enterprise Linux Documentation: https://docs.redhat.com/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| — | [Module Map](../MODULE-MAP.md) | [Module 01 Explorer](../interactive/index.html#fundamentals) | [Lab 00](../labs/00-Environment-Setup/README.md) · [Lab 01](../labs/01-Linux-Command-Basics/README.md) | [Module 02: Architecture & Boot →](../02-Linux-Architecture-and-Boot-Process/README.md) |
