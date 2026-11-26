# Lab 06: System Monitoring (CPU, Memory & Disk I/O)

**Difficulty:** Intermediate | **Estimated Effort:** ~40 minutes *(estimate)* | **Related Module:** [Module 09 — Memory, CPU & Performance](../../09-Memory-CPU-and-Performance/README.md)

---

## 1. Objective & Learning Outcomes
Capture baseline CPU, memory, swap, and block I/O metrics, correlate load averages with CPU core counts, distinguish `free` vs `available` RAM, and observe safe bounded workload spikes.

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM or WSL2; optional `sysstat` package (`sudo apt install -y sysstat` or `sudo dnf install -y sysstat`) for `iostat`/`mpstat`.

## 3. Concepts Covered
`nproc`, `uptime`, `free -h`, `/proc/meminfo`, `vmstat 1`, `iostat -xz`, page cache vs RSS.

## 4. Step-by-Step Instructions
```bash
# 1. Record idle baseline metrics
$ nproc
$ uptime
$ free -h
$ grep -E 'MemTotal|MemFree|MemAvailable|Cached|SwapTotal' /proc/meminfo
$ vmstat 1 5

# 2. Run a short, time-bounded CPU test in background and observe load + vmstat r
$ python3 -c "import time; end=time.time()+10; x=0
while time.time()<end: x+=1" &
$ BG_PID=$!
$ vmstat 1 5
$ wait "$BG_PID"

# 3. Inspect storage I/O stats (if sysstat is installed)
$ command -v iostat >/dev/null && iostat -xz 1 3 || echo "sysstat optional"
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- During the 10-second loop, `vmstat` runnable queue `r` increments by `1` and CPU `%us` rises on one core while `%wa` stays low.
- `free -h` confirms `available` remains high even when `buff/cache` holds cached filesystem pages.

## 6. Common Errors & Diagnosis
- **Misreading line 1 of `vmstat`:** Line 1 is cumulative averages since boot; read lines `2..N` for live 1-second intervals.

## 7. Safety Warnings & Cleanup
> **Warning:** Keep synthetic stress tests short and bounded (`10s` max). Never allocate unbounded RAM or disk writes (`dd`) on shared hosts.
- Verify the background Python PID exited (`jobs` empty).

## 8. Further Challenges & Interview Relevance
- Challenge: Create a temporary 50 MB file in `/tmp`, watch `buff/cache` rise in `free -h`, then remove the file cleanly (`rm /tmp/test50m`).
- Interview link: Directly demonstrates load average vs CPU cores and `available` vs `free` memory.
