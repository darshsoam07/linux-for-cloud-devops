# Module 09: Memory, CPU and Performance

**Difficulty:** Intermediate | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [CPU & Memory Diagnostic Decision Tree](../interactive/index.html#troubleshooting) | **Linked Lab:** [Lab 06 — System Monitoring](../labs/06-System-Monitoring/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Interpret Linux **load average** accurately relative to CPU cores (`nproc`) and `D`-state I/O wait.
2. Explain why Linux deliberately fills "free" RAM with **page cache** (`buff/cache`) and why `available` matters most.
3. Diagnose swap thrashing (`vmstat` `si`/`so`), storage latency (`iostat -xz`), and **OOM killer** events (`dmesg`, cgroups).
4. Spot Cloud VM bottlenecks such as AWS **CPU steal (`%st`)**, T-series CPU credits, and EBS IOPS throttling.

## Prerequisites

- [Module 08: Process Management](../08-Process-Management/README.md).

---

## 1. Introduction & Mental Model

Performance complaints ("the server is slow") almost always stem from saturation in one of four resources: **CPU**, **Memory**, **Disk I/O**, or **Network**. Guessing which one is saturated wastes outage minutes.

Two Linux truths prevent 80% of junior misdiagnoses:
1. **Load average is NOT CPU percentage.** On Linux, load average counts **both** CPU-runnable tasks (`R`) and uninterruptible I/O tasks (`D`). High load with low `%us` CPU almost always points to slow disk/NFS!
2. **Unused RAM is wasted RAM.** Linux caches disk reads in the **page cache**, making `free` look tiny even on a completely healthy server. Check **`available`** memory instead.

---

## 2. Core Concepts

- **CPU Metrics (`top` / `mpstat` / `vmstat`):**
  - `%us`: User-space application code.
  - `%sy`: Kernel syscalls, context switches, driver work.
  - `%wa`: CPU sitting idle while at least one task waits on disk I/O (`iowait`).
  - `%st` (**Steal Time**): Hypervisor scheduled another guest VM on the physical core while this Cloud VM wanted CPU.
- **Memory Anatomy (`free -h` / `/proc/meminfo`):**
  - **Anonymous / Process RSS:** App heaps and stacks — cannot be dropped from disk without swapping or killing.
  - **Page Cache & Buffers (`buff/cache`):** Reclaimable disk cache. Linux frees clean cache instantly when an application allocates RAM.
  - **`available`:** Best estimate of RAM ready for new workloads without heavy swapping.
- **Swap & OOM Killer:**
  - Swap holds inactive anonymous memory pages on disk. Non-zero swap *used* can be normal; sustained **swap-in (`si`) / swap-out (`so`)** rates in `vmstat` mean RAM thrashing!
  - When RAM and swap (or a container cgroup `memory.max` limit) run dry, the Linux **OOM killer** evaluates `/proc/<pid>/oom_score` (tuned by `oom_score_adj`) and terminates the worst offender (`SIGKILL`).

---

## 3. Internal Working / Execution Model

1. **Kernel Memory Reclamation:** As free pages shrink, `kswapd` reclaims clean page cache pages first. If demand keeps rising, direct reclaim stalls processes and writes cold pages to swap.
2. **Container / Cgroup v2 OOM Isolation:** Inside a container constrained by cgroup `memory.max`, reaching the limit invokes a **cgroup-scoped OOM kill** that kills processes only inside that cgroup — even if the host still has gigabytes of free RAM! (`memory.oom.group=1` can kill the entire cgroup together.)

---

## 4. Visual Explanation

![CPU scheduling, virtual memory page cache vs RSS, swap thrashing, OOM killer, and I/O bottlenecks](../assets/diagrams/09-visual.svg)

*Figure: Separating CPU run-queue/steal time, reclaimable RAM page cache vs anonymous RSS, swap thrashing, and storage latency.*

![Illustrative Terminal Breakdown of free -h and vmstat](../assets/terminal/vmstat-free-anatomy.svg)

*Figure: Annotated illustrative column breakdown of `free -h` and `vmstat 1` output fields.*

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `uptime`, `lscpu`, `nproc` | Load averages & core topology | `uptime`, `lscpu`, `nproc` | Normal user | Read-only; always compare load average against `nproc` |
| `free` | RAM & swap summary | `free -h` (human IEC units) | Normal user | Read **`available`**, never panic solely over low `free` |
| `vmstat` | CPU, runq, swap & I/O over time | `vmstat 1 5` (1-sec interval, 5 samples) | Normal user | Ignore the very first line (average since boot); read lines 2+ |
| `mpstat` | Per-CPU core breakdown | `mpstat -P ALL 1 3` (`sysstat` pkg) | Normal user | Spots single-threaded bottlenecks saturating 1 core on an 8-core VM |
| `iostat` | Block device throughput & latency | `iostat -xz 1` (`sysstat` pkg) | Normal user | High `await` + high `aqu-sz` = storage bottleneck |
| `iotop` | Per-process live disk I/O | `sudo iotop -ao` (accumulated active) | `sudo` | Requires `iotop` package; helpful when a log writer saturates IOPS |
| `swapon` | List active swap devices | `swapon --show` | Normal user | Read-only; verify before changing swap files |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** demonstrating standard `procps-ng` and `sysstat` formatting. Numbers vary per workload.

```bash
# 1. Compare load average against CPU cores (Normal user)
$ nproc && uptime
# Illustrative example output:
# 4
# 14:22:05 up 19 days,  3:11,  1 user,  load average: 8.40, 6.20, 3.10

# 2. Check memory availability and swap movement (Normal user)
$ free -h
# Illustrative example output:
#                total        used        free      shared  buff/cache   available
# Mem:            15Gi       6.2Gi       740Mi       128Mi       8.6Gi       9.0Gi
# Swap:          2.0Gi          0B       2.0Gi

$ vmstat 1 3
# Illustrative example output:
# procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
#  r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
#  1  4      0 757760 212400 8801200   0    0    12  4200  910 1840 12  4 31 53  0

# 3. Check kernel ring buffer for OOM killer activity (Administrative)
$ sudo dmesg -T | grep -i -E 'oom|killed process'
```

**Interpretation:**
- On this 4-core host (`nproc = 4`), load average `8.40` looks huge, yet `vmstat` line 2 shows `r = 1` (only 1 task wants CPU), **`b = 4` (4 tasks blocked in uninterruptible I/O)**, and **`wa = 53%`**. The bottleneck is **disk/storage I/O**, not CPU compute!
- Meanwhile, `free -h` shows `free = 740Mi` alongside **`available = 9.0Gi`** and `si/so = 0` — memory is completely healthy.

---

## 7. Distribution Differences

- **`sysstat` Tools (`mpstat`, `iostat`, `sar`):** Not installed by default on minimal Ubuntu or RHEL cloud AMIs. Install with `sudo apt install sysstat` (Debian/Ubuntu) or `sudo dnf install sysstat` (RHEL/Rocky).
- **Swappiness & `zram`:** Fedora/newer RHEL derivatives sometimes configure compressed RAM swap (`zram`), while many cloud EC2 images ship with zero disk swap by default unless configured.

---

## 8. Cloud, DevOps & SRE Relevance

- **AWS EC2 CPU Steal & Burstable Instances:** Watch `%st` in `top`/`vmstat` on shared-tenancy or `t3`/`t4g` burstable instances. Exhausting CPU credits causes hypervisor throttling that spikes `%st` even though guest processes did not change.
- **EBS IOPS & Volume Queue Saturation:** GP2/GP3 EBS volumes enforce IOPS and MB/s caps. Exceeding baseline IOPS pushes `iostat` `await` up, traps processes in `D` state, and drives Linux load average skyward.
- **Kubernetes Node Pressure & Pod Eviction:** `kubelet` monitors `memory.available` and `nodefs.available`; container memory limits trigger cgroup OOM kills (`Exit 137`) long before host swap or global OOM fires.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** A Java microservice container restarts repeatedly overnight with exit status `137`, while the host VM monitoring graph shows only `45%` host RAM used.

1. **Evidence Check:** Run `docker inspect <container> --format '{{.State.OOMKilled}} {{.State.ExitCode}}'`, check `sudo dmesg -T | grep -i oom`, and inspect the container's cgroup limit (`memory.max` in `/sys/fs/cgroup/...`).
2. **Root Cause:** The container had a cgroup memory limit of `1Gi`, while the JVM heap (`-Xmx`) plus off-heap metaspace/threads exceeded `1Gi`. The kernel cgroup OOM killer terminated the container cleanly inside its own cgroup without harming host RAM.
3. **Safe Fix:** Align JVM memory flags (`-XX:MaxRAMPercentage`) inside the cgroup limit or size the container/Pod memory limit appropriately after profiling real heap usage.

---

## 10. Hands-on Exercises

Complete [Lab 06 — System Monitoring](../labs/06-System-Monitoring/README.md):
1. Record baseline `nproc`, `uptime`, `free -h`, `vmstat 1 5`, and `df -hT` on your lab VM.
2. Run a short controlled, bounded stress test (e.g., `dd` or Python CPU loop inside a scratch folder, then clean up immediately) and observe how `r`, `us`, `wa`, and `buff/cache` respond.
3. Inspect `/proc/meminfo` (`MemTotal`, `MemFree`, `MemAvailable`, `Cached`) and match them to `free -h`.

---

## 11. Interview Questions (With Answers)

1. **Why can Linux show only 200 MB in `free` memory while still having plenty of memory available?**
   - *Answer:* Linux uses spare physical RAM for filesystem page cache and slab caches to accelerate disk reads. That memory is immediately reclaimable; `available` (`MemAvailable` in `/proc/meminfo`) reflects usable headroom accurately.

2. **How do you distinguish a CPU bottleneck from an I/O bottleneck when load average is high?**
   - *Answer:* Compare load average with `nproc`, then run `vmstat 1` and `iostat -xz 1`. High runnable queue (`r > cores`) and high `%us`/`%sy` indicates CPU saturation; high blocked tasks (`b`), high `%wa`, and high `iostat` `await` indicates disk/storage I/O saturation.

3. **How does the OOM killer choose a process, and how do cgroup OOMs differ from global OOMs?**
   - *Answer:* The kernel scores tasks using `/proc/<pid>/oom_score` (influenced by memory footprint and `oom_score_adj`, where `-1000` exempts a task). A cgroup v2 OOM kills only tasks inside the cgroup breaching `memory.max`, protecting sibling workloads on the same host.

---

## 12. Knowledge Check

1. **In `vmstat 1`, which pair of columns directly shows active swapping to and from disk?**
   - A) `bi` / `bo`  B) `si` / `so`  C) `us` / `sy`  D) `in` / `cs`
   - **Answer: B.** `si` (swap-in) and `so` (swap-out) report active paging between RAM and swap space (`bi`/`bo` are general block I/O).

2. **On a Cloud VM, what does high `%st` in `top` indicate?**
   - A) Disk storage failure  B) Network packet loss  C) Hypervisor CPU steal time  D) Zombie process leak
   - **Answer: C.** `%st` measures time the virtual CPU waited while the physical hypervisor served other guests or throttled credits.

---

## 13. Quick Revision

- Load average = `R` (runnable) + `D` (uninterruptible I/O) — always normalize by `nproc`.
- Read **`available`** in `free -h`, not `free`.
- `vmstat 1`: `r` vs cores, `b` & `wa` (I/O), `si/so` (swap thrashing), `st` (cloud steal).
- Check `dmesg -T | grep -i oom` for OOM killer forensics.

---

## 14. Official Technical References

- Linux Kernel Procfs & Cgroup v2 Docs (`/proc/meminfo`, `oom_score`, `memory.max`): https://docs.kernel.org/
- Linux man-pages (`free(1)`, `vmstat(8)`, `iostat(1)`, `proc(5)`): https://man7.org/linux/man-pages/
- Kubernetes Node Resource Management: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 08: Process Management](../08-Process-Management/README.md) | [Module Map](../MODULE-MAP.md) | [Performance Decision Tree](../interactive/index.html#troubleshooting) | [Lab 06](../labs/06-System-Monitoring/README.md) | [Module 10: Networking & DNS →](../10-Linux-Networking-and-DNS/README.md) |
