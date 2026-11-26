# Lab 13: Production Troubleshooting Scenarios

**Difficulty:** Advanced | **Estimated Effort:** ~60 minutes *(estimate)* | **Related Module:** [Module 16 — Linux Troubleshooting](../../16-Linux-Troubleshooting/README.md)

---

## 1. Objective & Learning Outcomes
Safely stage and diagnose four classic Linux production incidents inside an isolated scratch workspace: (A) deleted-but-open log holding disk space, (B) missing parent directory `+x` traversal permission, (C) service bound to `127.0.0.1` instead of reachable address / port conflict, and (D) strict Bash / cron environment failure.

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM or WSL2 (`lsof`, `python3`, `curl`, `iproute2`). **Never stage fault simulations on production hosts.**

## 3. Concepts Covered
`df -hT`, `df -i`, `sudo lsof +L1`, `namei -l`, `ss -tulpn`, `env -i`, non-destructive evidence collection, safe recovery.

## 4. Step-by-Step Instructions

### Scenario A — Deleted-But-Open File Descriptor Leak (Safe Scratch Simulation)
```bash
$ mkdir -p ~/lab13-triage && cd ~/lab13-triage
# Create a 50 MB dummy file and keep an open file descriptor to it via Python
$ truncate -s 50M app-leak.log
$ python3 -c "import time; f=open('app-leak.log','rb'); time.sleep(120)" &
$ LEAK_PID=$!
$ sleep 1
$ rm app-leak.log
$ ls -lh app-leak.log 2>&1 || true   # Gone from directory!
$ lsof -p "$LEAK_PID" | grep deleted || lsof +L1 2>/dev/null | grep app-leak
# Recovery: stop/reload the process holding the deleted FD
$ kill -TERM "$LEAK_PID" && wait "$LEAK_PID" 2>/dev/null || true
```

### Scenario B — Hidden Permission Traversal Failure (`namei -l`)
```bash
$ mkdir -p parent_dir/child_dir
$ printf 'ok\n' > parent_dir/child_dir/data.txt
$ chmod 644 parent_dir/child_dir/data.txt
$ chmod 600 parent_dir          # Missing +x on parent!
$ namei -l "$PWD/parent_dir/child_dir/data.txt"
# Fix cleanly:
$ chmod 750 parent_dir
$ cat parent_dir/child_dir/data.txt
```

### Scenario C — Port Collision Detection (`ss -tulpn`)
```bash
$ python3 -m http.server 8091 --bind 127.0.0.1 >/dev/null 2>&1 &
$ P1=$!
$ sleep 1
# Simulate second app failing to bind port 8091:
$ python3 -m http.server 8091 --bind 127.0.0.1 2>&1 || true
$ ss -tulpn | grep 8091
$ kill -TERM "$P1" && wait "$P1" 2>/dev/null || true
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- In Scenario A, `lsof` displays `(deleted)` next to `app-leak.log` until `$LEAK_PID` exits gracefully (`SIGTERM`).
- In Scenario B, `namei -l` reveals `drw-------` on `parent_dir` even though `data.txt` is `-rw-r--r--`.
- In Scenario C, the second listener fails with `Address already in use`, and `ss -tulpn` identifies `$P1`.

## 6. Common Errors & Diagnosis
- **Running `rm` again on a deleted-open file:** Fails (`No such file or directory`); only closing the FD / reloading the process reclaims blocks.

## 7. Safety Warnings & Cleanup
> **Warning:** Confirm PIDs belong to your test commands before sending `kill`. Keep all files inside `~/lab13-triage`.
```bash
$ cd ~ && rm -rf ~/lab13-triage
```

## 8. Further Challenges & Interview Relevance
- Challenge: Practice writing a 6-line RCA note for Scenario A explaining why `du` missed the 50 MB leak.
- Interview link: Directly mirrors senior SRE "disk full with `du` mismatch" and "Address already in use" troubleshooting probes.
