# Module 08: Process Management

**Difficulty:** Intermediate | **Estimated Study Time:** ~60–75 minutes *(estimate)* | **Interactive:** [Process Lifecycle & Signal Simulator](../interactive/index.html#processes) | **Linked Lab:** [Lab 05 — Process Management](../labs/05-Process-Management/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Explain how processes are spawned (`fork()` / `clone()` + `execve()`), identified (`PID` / `PPID`), and reaped (`wait()`).
2. Inspect running processes, CPU/memory sorting, and parent-child hierarchies (`ps`, `top`, `htop`, `pgrep`, `pstree`).
3. Contrast `SIGTERM` (15), `SIGINT` (2), `SIGHUP` (1), and `SIGKILL` (9) — and explain why `SIGKILL` is a last resort.
4. Explain **zombie (`Z`)** and **uninterruptible sleep (`D`)** states accurately without mythologizing them.
5. Diagnose container PID 1 signal-forwarding and zombie-reaping failures in Docker and Kubernetes.

## Prerequisites

- [Module 02: Architecture & Boot Process](../02-Linux-Architecture-and-Boot-Process/README.md) and [Module 07: Users & Groups](../07-Linux-Users-and-Groups/README.md).

---

## 1. Introduction & Mental Model

A **program** is passive code sitting on disk (e.g., `/usr/bin/nginx`); a **process** is a live running instance of that program tracked in kernel memory with a unique **PID**, parent **PPID**, virtual address space, open file descriptors, UID/GID credentials, and scheduling state.

Every process except PID 1 (`systemd` or container entrypoint) has a parent. When a process finishes, it enters **Zombie (`Z`)** state briefly until its parent reads its exit status via `wait()`.

---

## 2. Core Concepts

- **Process States (`STAT` in `ps`):**
  - `R` (**Running / Runnable**): Actively executing on CPU or ready in the run queue.
  - `S` (**Interruptible Sleep**): Waiting for an event (network socket, timer, keyboard); responds immediately to signals.
  - `D` (**Uninterruptible Sleep**): Usually waiting directly inside a kernel I/O syscall (slow disk, stalled NFS mount). **Cannot be interrupted even by `SIGKILL`** until the I/O completes or times out.
  - `T` (**Stopped**): Paused by job control (`Ctrl+Z` / `SIGTSTP`) or `SIGSTOP` / debugger.
  - `Z` (**Zombie**): Process already terminated and freed its memory, leaving only a tiny process-table slot holding its exit code until the parent calls `wait()`.
- **Orphan vs Zombie:**
  - An **orphan**'s parent exited first; the kernel reparents it to PID 1 (or a designated subreaper), which reaps it upon exit.
  - A **zombie** already exited, but its *living* parent forgot to call `wait()`.
- **Signals:** Asynchronous notifications sent to processes (`kill` sends signals; it does not strictly mean "destroy"):
  - `SIGHUP (1)`: Hangup / commonly used by daemons like Nginx to reload config cleanly.
  - `SIGINT (2)`: Terminal interrupt (`Ctrl+C`).
  - `SIGTERM (15)`: **Default polite shutdown request.** App can trap it, drain requests, flush buffers, and close DB connections.
  - `SIGKILL (9)`: Handled directly by the kernel; cannot be caught or ignored; destroys the process abruptly (risks corrupted state or uncleaned locks).
- **Scheduling Niceness (`nice` / `renice`):** Ranges from `-20` (highest priority) to `+19` (lowest priority; default `0`). Increasing niceness (`nice -n 10`) yields CPU politely to latency-critical services.

---

## 3. Internal Working / Execution Model

1. **Creation (`fork`/`exec`):** A shell creates a child via `clone()`/`fork()` (copying memory/FDs via Copy-on-Write) and the child invokes `execve()` to replace its image with the target binary.
2. **Shutdown (`SIGTERM` → grace → `SIGKILL`):** Service managers (`systemd`, `docker stop`, Kubernetes `kubelet`) send `SIGTERM`, wait a configurable grace window (`TimeoutStopSec` / `terminationGracePeriodSeconds`, e.g., 10–30 s), and send `SIGKILL` only if the process ignores `SIGTERM`.
3. **Managed Daemons:** Never use manual `kill -9` on `systemd`-managed services when `systemctl stop` or `systemctl restart` is appropriate; `systemd` tracks the entire service cgroup and avoids partial restarts.

---

## 4. Visual Explanation

![Linux process lifecycle (fork/execve), process states R S D T Z, signals, and PID 1 reaping](../assets/diagrams/08-visual.svg)

*Figure: Process creation, state transitions (`R/S/D/T/Z`), graceful vs forced termination, and container PID 1 signal behavior.*

```mermaid
stateDiagram-v2
    [*] --> Running_R: fork() + execve()
    Running_R --> Sleep_S: Wait event / socket
    Sleep_S --> Running_R: Event ready
    Running_R --> DiskWait_D: Kernel I/O syscall
    DiskWait_D --> Running_R: I/O completes
    Running_R --> Stopped_T: SIGTSTP / SIGSTOP
    Stopped_T --> Running_R: SIGCONT (fg / bg)
    Running_R --> Zombie_Z: exit(code)
    Zombie_Z --> [*]: Parent wait() or PID 1 reap
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `ps` | Point-in-time process snapshot | `ps aux`, `ps -ef`, `ps -eo pid,ppid,stat,%cpu,%mem,comm --sort=-%cpu` | Normal user | Read-only; use custom `-o` columns in scripts instead of scraping `top` |
| `top` / `htop` | Live process & resource viewer | `top -H` (threads), press `P` (CPU), `M` (Mem), `q` (quit) | Normal user | Interactive; `htop` may need separate package install |
| `pgrep` / `pstree` | Match PIDs / show parent-child tree | `pgrep -a nginx`, `pstree -p` | Normal user | `pgrep` avoids matching its own grep line (unlike naive `ps \| grep`) |
| `kill` / `pkill` | Send signal to PID or name | `kill -TERM PID`, `kill -KILL PID`, `pkill -TERM -f pattern` | Own procs; others need `sudo` | **Risk:** Verify exact PIDs before `kill`; `pkill -f` can match broader strings or your own shell if careless! |
| `jobs`, `fg`, `bg`, `nohup` | Terminal session job control | `cmd &`, `jobs`, `fg %1`, `bg %1`, `nohup cmd > out.log 2>&1 &` | Normal user | Background jobs (`&`) still die on SSH disconnect (`SIGHUP`) unless detached (`nohup`/`tmux`/`systemd`) |
| `nice`, `renice` | Adjust CPU scheduling priority | `nice -n 10 backup.sh`, `sudo renice -n -5 -p PID` | Lower prio: user; Raise (`<0`): `sudo` | Useful for keeping compression/backups from starving APIs |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** matching standard `procps-ng` (`ps`, `pgrep`, `kill`) output. PIDs and resource percentages vary on every system.

```bash
# 1. Inspect process tree & top CPU consumers (Normal user)
$ ps -eo pid,ppid,stat,%cpu,%mem,comm --sort=-%cpu | head -n 6
# Illustrative example output:
#     PID    PPID STAT %CPU %MEM COMMAND
#    2140    1980 Rsl  48.2  3.1 java
#    1420       1 Ss    0.4  0.8 nginx
#    1421    1420 S     0.2  0.5 nginx
#    2994    1980 Z     0.0  0.0 defunct-worker <defunct>

# 2. Safe background job control & graceful termination (Normal user)
$ sleep 120 &
# Illustrative example output: [1] 4812
$ ps -p 4812 -o pid,ppid,stat,comm
$ kill -TERM 4812
$ wait 4812 2>/dev/null; echo "Exit code: $?"
# Illustrative example output: Exit code: 143   (128 + 15 SIGTERM)
```

**Interpretation:**
- `PID 2994` shows `STAT=Z` (`<defunct>`). Its parent `PPID 1980` is still alive and has not called `wait()`; running `kill -9 2994` will do nothing because `2994` is already dead.
- Exit code `143` equals `128 + 15` (`SIGTERM`), while `137` equals `128 + 9` (`SIGKILL` / OOM kill). This convention lets CI/CD logs and container exit codes tell you *which signal* stopped a task!

---

## 7. Distribution Differences

- **Minimal Containers vs Full Distros:** BusyBox `ps` (Alpine) accepts fewer GNU/BSD flags (`ps aux` works on modern BusyBox, while custom `-eo ... --sort=` may not). Always test `ps` flags inside minimal base images when writing container health scripts.

---

## 8. Cloud, DevOps & SRE Relevance

- **Container PID 1 Problem:** In Dockerfiles, shell-form `CMD my-server` runs `/bin/sh -c my-server` as PID 1. Many shells do **not** forward `SIGTERM` to the child app on `docker stop` or Kubernetes Pod eviction, causing every deploy to hang for the full 10–30 s grace period before getting abruptly `SIGKILL`ed (`Exit 137`)! Use **exec-form JSON array** (`CMD ["/usr/local/bin/my-server"]`) or an init shim (`--init` / `tini`) to forward signals and reap zombies.
- **Unkillable `D`-State Tasks in Cloud Storage:** If an EC2 instance experiences a hung NFS/EFS mount, processes stuck in `D` state raise system load average dramatically and resist `kill -9`. Restoring or lazily unmounting (`umount -l` carefully) the stalled storage target resolves the deadlock rather than repeated `kill -9` calls.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** Monitoring alerts that 400 `<defunct>` zombie processes appeared on an app server.

1. **Evidence Check:** Run `ps -eo pid,ppid,stat,comm | awk '$3 ~ /^Z/'` to identify the shared `PPID`.
2. **Root Cause:** A buggy parent worker manager (`PPID 1980`) spawned short-lived helper scripts without calling `wait()` or handling `SIGCHLD`.
3. **Safe Remediation:** Do not waste time sending `kill -9` to zombie PIDs. Inspect the parent (`ps -fp 1980`), capture logs, and safely restart or reload the **parent** service via `systemctl restart` (after draining traffic) so PID 1 reaps the orphaned zombies and the bug can be patched.

---

## 10. Hands-on Exercises

Complete [Lab 05 — Process Management](../labs/05-Process-Management/README.md):
1. Launch two harmless `sleep` processes in the background, inspect their `PID`, `PPID`, and `STAT` (`S`) with `ps -eo pid,ppid,stat,comm`.
2. Send `SIGTERM` (`kill -TERM PID`) to one and verify exit status `143`, and practice `Ctrl+Z`, `jobs`, `bg %1`, and `fg %1`.
3. Start a low-priority task with `nice -n 15 sleep 60 &` and verify its `NI` value via `ps -o pid,ni,comm`.

---

## 11. Interview Questions (With Answers)

1. **What is the difference between `SIGTERM` (15) and `SIGKILL` (9), and why avoid `kill -9` first?**
   - *Answer:* `SIGTERM` requests clean termination that the application can intercept to flush writes, release locks, and close sockets gracefully. `SIGKILL` is enforced immediately by the kernel and cannot be trapped, risking corrupted files, stale lockfiles, and dropped in-flight requests.
   - *Follow-up:* What container exit code indicates `SIGKILL`? *(`137` = `128 + 9`.)*

2. **What is a zombie process (`Z`), and can you kill it with `kill -9`?**
   - *Answer:* A zombie has already finished execution and freed its memory; only its exit status entry stays in the process table until its parent calls `wait()`. You cannot kill it with `kill -9` because it is already dead — you fix or restart its parent (`PPID`) so PID 1 reaps it.

3. **Why might a process ignore `kill -9` even when run by `root`?**
   - *Answer:* Processes in `D` (uninterruptible I/O sleep, e.g., hung NFS) or `Z` (already terminated) will not respond to `SIGKILL` immediately.

---

## 12. Knowledge Check

1. **Which `ps` state letter indicates a process blocked in uninterruptible kernel I/O sleep?**
   - A) `R`  B) `S`  C) `D`  D) `T`
   - **Answer: C.** `D` represents uninterruptible sleep; signals stay pending until kernel I/O returns.

2. **Which Dockerfile syntax ensures your app runs directly as PID 1 so it receives `SIGTERM` from `docker stop`?**
   - A) `CMD /app/server`  B) `CMD ["/app/server"]`  C) `RUN /app/server &`  D) `SHELL ["/bin/sh"]`
   - **Answer: B.** JSON exec-form runs `/app/server` directly without wrapping in `/bin/sh -c`.

---

## 13. Quick Revision

- `fork()` + `execve()` starts processes; `wait()` reaps children.
- States: `R` running, `S` sleep, `D` disk/I/O uninterruptible wait, `T` stopped, `Z` zombie.
- Always prefer `systemctl stop/restart` for daemons and `SIGTERM` (`15`) before `SIGKILL` (`9`).
- Container PID 1 must forward `SIGTERM` and reap zombies.

---

## 14. Official Technical References

- Linux man-pages (`ps(1)`, `kill(1)`, `signal(7)`, `wait(2)`): https://man7.org/linux/man-pages/
- GNU Bash Job Control: https://www.gnu.org/software/bash/manual/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 07: Users & Groups](../07-Linux-Users-and-Groups/README.md) | [Module Map](../MODULE-MAP.md) | [Process & Signal Simulator](../interactive/index.html#processes) | [Lab 05](../labs/05-Process-Management/README.md) | [Module 09: Memory, CPU & Performance →](../09-Memory-CPU-and-Performance/README.md) |
