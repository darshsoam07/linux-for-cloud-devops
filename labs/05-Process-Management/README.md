# Lab 05: Process Management & Signals

**Difficulty:** Intermediate | **Estimated Effort:** ~30–40 minutes *(estimate)* | **Related Module:** [Module 08 — Process Management](../../08-Process-Management/README.md)

---

## 1. Objective & Learning Outcomes
Inspect process states (`R/S/D/T/Z`) and parent-child hierarchies, manage background shell jobs, and compare `SIGTERM` (`15`) vs `SIGKILL` (`9`) behavior cleanly.

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM, WSL2, or container; `procps` and `psmisc` (`pstree`) installed.

## 3. Concepts Covered
`PID`, `PPID`, `ps -eo`, `pgrep`, `pstree`, background jobs (`&`, `jobs`, `fg`, `bg`), `nice`, `SIGTERM` vs `SIGKILL`.

## 4. Step-by-Step Instructions
```bash
# 1. Start two harmless sleep tasks in the background
$ sleep 300 &
$ nice -n 15 sleep 300 &
$ jobs -l

# 2. Inspect PID, PPID, niceness, and STAT
$ ps -eo pid,ppid,ni,stat,comm | grep sleep
$ pstree -p $$

# 3. Terminate gracefully with SIGTERM (15) and observe exit code 143
$ pid1=$(pgrep -n sleep)
$ kill -TERM "$pid1"
$ wait "$pid1" 2>/dev/null; echo "Exit status after SIGTERM: $?"

# 4. Terminate the remaining sleep job with SIGKILL (9) for comparison (Exit 137)
$ pid2=$(pgrep -n sleep)
$ kill -KILL "$pid2"
$ wait "$pid2" 2>/dev/null; echo "Exit status after SIGKILL: $?"
```

## 5. Expected Results & Verification
> **Illustrative example output:**
```text
Exit status after SIGTERM: 143
Exit status after SIGKILL: 137
```
Verify `pgrep sleep` returns no leftover processes (`exit 1`).

## 6. Common Errors & Diagnosis
- **`ps aux | grep sleep` prints `grep` itself:** Use `pgrep -a sleep` or `grep '[s]leep'` to avoid matching the `grep` command.

## 7. Safety Warnings & Cleanup
> **Warning:** Verify exact PIDs before running `kill`. Never kill PID 1 or system daemons directly with `SIGKILL`.
```bash
$ pkill -f "sleep 300" 2>/dev/null || true
```

## 8. Further Challenges & Interview Relevance
- Challenge: Run `sleep 60` in the foreground, press `Ctrl+Z`, inspect `STAT=T` in a second shell, then resume with `bg %1` and stop cleanly.
- Interview link: Explains why `143` (`128+15`) vs `137` (`128+9`) matters in Docker and Kubernetes exit codes.
