# Module 16: Linux Troubleshooting

**Difficulty:** Advanced | **Estimated Study Time:** ~90 minutes *(estimate)* | **Interactive:** [Diagnostic Decision Trees](../interactive/index.html#troubleshooting) | **Linked Labs:** [Lab 13 — Production Troubleshooting](../labs/13-Production-Troubleshooting/README.md), [Lab 14 — Capstone](../labs/14-Capstone/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Apply a repeatable, evidence-first SRE troubleshooting method without destroying forensic state.
2. Isolate failures systematically using the **USE Method** (Utilization, Saturation, Errors) across CPU, Memory, Disk/Inodes, Network/DNS, `systemd`, and Containers.
3. Resolve deceptive Linux failure modes: deleted-but-open log files (`lsof +L1`), inode exhaustion (`df -i`), read-only filesystem remounts, and silent DNS vs TCP timeouts.
4. Execute safe, minimal, reversible mitigations with explicit rollback plans and write clear blameless Root Cause Analyses (RCAs).

## Prerequisites

- [Modules 01–15](../MODULE-MAP.md).

---

## 1. Introduction & Mental Model

Under outage pressure, amateurs jump straight to restarting services, deleting logs, or rebooting instances — destroying the exact evidence needed to find the root cause and often making the outage worse.

Production SREs follow a disciplined **6-step evidence loop**:
1. **Define Impact & Scope:** Who is affected, which service/region/port, exact error message?
2. **Establish Time Window & Changes:** When did it start (`14:12 UTC`)? What deployed, scaled, rotated, or patched right before?
3. **Collect Read-Only Evidence:** Inspect metrics, sockets, filesystems, and logs *before* altering anything.
4. **Form & Test a Falsifiable Hypothesis:** Separate look-alike causes (e.g., DNS failure vs firewall drop vs closed socket).
5. **Apply Smallest Reversible Mitigation:** Verify rollback path before executing.
6. **Verify End-to-End Recovery & Write Blameless RCA.**

---

## 2. Core Diagnostic Framework (Symptom → Evidence Runbooks)

| Domain / Symptom | First Read-Only Checks | Common Hidden Trap | Safe Next Action |
|---|---|---|---|
| **CPU Saturation** | `uptime`, `nproc`, `ps -eo pid,ppid,stat,%cpu,comm --sort=-%cpu`, `vmstat 1 5` | High load average caused by `D`-state I/O wait (`%wa`), or Cloud `%st` CPU steal | Correlate `r` vs cores; check `iostat -xz 1`; scale/throttle offender safely |
| **Memory / OOM** | `free -h`, `vmstat 1 5` (`si/so`), `sudo dmesg -T \| grep -i oom` | Low `free` with high `available` is healthy cache; container cgroup OOM kills without host RAM exhaustion | Inspect `docker inspect` / cgroup `memory.max` & `/proc/<pid>/status` RSS |
| **Disk / Inode Full** | `df -hT`, `df -i`, `sudo du -xhd1 /var`, `sudo lsof +L1` | `rm` on an open log hides it from `du` while blocks stay pinned by running PID! Or `df -i` hits 100% | Truncate/rotate gracefully (`truncate -s 0` or `logrotate` + `USR1`/`reload`), clean verified old artifacts |
| **Read-Only FS** | `mount \| grep '(ro,'`, `sudo dmesg -T \| grep -i -E 'ext4\|xfs\|i/o error'` | Kernel remounted `/` or `/data` read-only (`ro`) after underlying disk I/O errors | Capture logs off-host, snapshot volume, run `fsck`/`xfs_repair` ONLY while unmounted |
| **Network / DNS** | `ip -br addr`, `ip route get IP`, `getent hosts NAME`, `dig`, `sudo ss -tulpn`, `curl -Iv` | Service bound to `127.0.0.1` instead of `0.0.0.0`, or Cloud SG/NACL blocking traffic | Pinpoint layer (DNS vs Route vs SG/FW vs Socket); fix narrow rule |
| **Service / Boot** | `systemctl --failed`, `systemctl status UNIT`, `sudo journalctl -u UNIT -b -n 100` | Bad `/etc/fstab` UUID dropping VM to `emergency.target`, or `active` without `enabled` | Run `nginx -t` / `sshd -t` / `findmnt --verify` before reloading or rebooting |
| **Containers** | `docker ps -a`, `docker logs --tail 100`, `docker inspect`, `df -hT /var/lib/docker` | Host `/var/lib/docker` full, bind-mount UID mismatch, or PID 1 ignoring `SIGTERM` | Fix host disk/permissions/entrypoint cleanly |

---

## 3. Deep-Dive Runbooks for Classic Production Failures

### Runbook A: "Disk Is 100% Full (`No space left on device`), Yet `du` Only Shows 40%"
1. **Verify both blocks and inodes:** `df -hT` and `df -i`.
2. **Check hidden mountpoints:** Did files get written underneath a mount directory *before* the disk mounted? Unmounting or bind-mounting `/` temporarily reveals hidden files.
3. **Check deleted-but-open files:** Run `sudo lsof +L1` (files with link count `0` still held open by a running process).
4. **Why it happened:** Someone ran `rm /var/log/app.log` while `app` still had the file descriptor open. The directory entry vanished (`du` misses it), while kernel space stays allocated until the FD closes.
5. **Safe Fix:** Either reload/restart the service cleanly via `systemctl reload/restart` (releasing the old FD) or, if restart must wait, truncate the open FD safely via `/proc/<PID>/fd/<FD>` after confirming no log archival is needed — and configure `logrotate` properly so it never recurs.

### Runbook B: "Web Application Unreachable (`502` / Timeout / Refused)"
1. From client/app host: `getent hosts HOST` and `dig HOST` (prove DNS).
2. On server: `sudo ss -tulpn | grep :PORT` (prove daemon is listening on `0.0.0.0` or NIC IP, not `127.0.0.1`).
3. Check local endpoint directly on server: `curl -Iv http://127.0.0.1:PORT`.
4. Check `sudo ufw status` / `sudo firewall-cmd --list-all` AND Cloud Security Groups / NACLs.
5. Check `systemctl status UNIT` and `sudo journalctl -u UNIT -n 100 --no-pager` (e.g., upstream backend down → Nginx returns `502 Bad Gateway`).

---

## 4. Visual Explanation

![SRE evidence-first Linux troubleshooting workflow across 5 diagnostic lanes and blameless RCA](../assets/diagrams/16-visual.svg)

*Figure: Evidence-first incident workflow branching across CPU, RAM/OOM, Disk/Inodes, Network/DNS, and Service/Container triage.*

```mermaid
flowchart TD
    INC["Incident Reported"] --> OBS["1. Impact, Timeline & Recent Changes"]
    OBS --> RO["2. Read-Only Evidence (uptime, df -hT/i, free -h, ss, journalctl)"]
    RO --> ISO{"Which Layer Failed?"}
    ISO -->|CPU / IO| CPU["vmstat 1 -> r vs wa/st -> iostat -xz"]
    ISO -->|RAM / OOM| MEM["free available -> dmesg oom -> cgroup memory.max"]
    ISO -->|Disk / Inode| DSK["df -i / du -xhd1 / lsof +L1"]
    ISO -->|Net / DNS| NET["getent/dig -> ip route -> ss -tulpn -> SG/FW"]
    ISO -->|Unit / App| SVC["systemctl status -> journalctl -u -> config test"]
    CPU & MEM & DSK & NET & SVC --> FIX["3. Smallest Reversible Fix + Rollback Plan -> Verify -> RCA"]
```

---

## 5. High-Risk Repair Safeguards

> **Destructive Operation Warnings:**
> - **`fsck` / `xfs_repair`:** **NEVER** run filesystem repair on a mounted read-write filesystem — severe data corruption occurs. Unmount first or boot rescue mode after taking a snapshot.
> - **`rm -rf` / `truncate`:** Verify exact paths and open processes before removing data; double-check variables are non-empty.
> - **`iptables -F` / `systemctl disable`:** Never flush firewall rules or disable `sshd`/network units over SSH without a console recovery path.

---

## 6. Hands-on Exercises

Practice realistic staged failures safely inside your disposable lab VM:
- [Lab 13 — Production Troubleshooting](../labs/13-Production-Troubleshooting/README.md): Diagnose and cleanly remediate staged deleted-open-file leaks, inode pressure, wrong directory permissions, and port conflicts.
- [Lab 14 — Capstone Incident Simulation](../labs/14-Capstone/README.md): Solve a multi-layer Linux + service + networking outage from symptom to verified recovery and write a blameless RCA.

---

## 7. Blameless Incident Report (RCA) Template

Use this structure in [Lab 13](../labs/13-Production-Troubleshooting/README.md) and [Lab 14](../labs/14-Capstone/README.md):
- **Incident Summary & Impact:** What degraded, who was affected, duration (UTC).
- **Timeline & Trigger:** Chronological sequence of events and recent changes.
- **Verified Evidence Collected:** Exact command outputs / log lines (facts separated from guesses).
- **Root Cause & Contributing Factors:** Underlying technical mechanism + why safeguards missed it.
- **Remediation & Verification:** Change applied, rollback readiness, and post-fix verification checks.
- **Preventive Action Items:** Concrete engineering fixes (alerts, `logrotate`, `nofail`, resource limits, runbooks).

---

## 8. Interview Questions (With Answers)

1. **A production server reports `No space left on device`, yet `du -sh /*` shows 20 GB free. Give three possible causes and how you verify each safely.**
   - *Answer:* (1) **Deleted-but-open files** still held by a running process (`sudo lsof +L1`); (2) **Inode exhaustion** (`df -i` at 100% from tiny files); (3) **Files hidden under a mount point** written before another filesystem mounted over that path.
   - *Follow-up:* Why shouldn't you fix a deleted-open log simply by running `rm` again? *(The directory entry is already gone; `rm` cannot unlink what has no name — you must reload/restart the owning process or release the FD.)*

2. **Before restarting a crashed production daemon, what evidence should you collect first?**
   - *Answer:* Current unit state (`systemctl status`), recent unit/boot logs (`journalctl -u UNIT -n 200`), listening ports (`ss -tulpn`), memory/OOM signals (`dmesg -T | grep -i oom`, `free -h`), disk/inode headroom (`df -hT`, `df -i`), and recent config/deploy diffs.

---

## 9. Knowledge Check

1. **Which command reveals deleted files still occupying disk blocks because a running process holds them open?**
   - A) `df -i`  B) `sudo lsof +L1`  C) `find / -empty`  D) `ls -li`
   - **Answer: B.** `lsof +L1` lists open files with link count (`nlink`) below 1.

2. **If `dmesg` shows `EXT4-fs error` and `mount` lists `/` as `(ro,relatime)`, what is your immediate safest action?**
   - A) Run `fsck -y /` while booted normally  B) Capture diagnostic logs/snapshot externally and prepare unmounted rescue/replacement  C) Run `chmod 777 /`  D) Ignore it until next month
   - **Answer: B.** Running `fsck` on a live mounted root filesystem risks irreversible corruption.

---

## 10. Official Technical References

- Linux man-pages (`lsof(8)`, `dmesg(1)`, `fsck(8)`, `systemctl(1)`): https://man7.org/linux/man-pages/
- systemd Journal & Emergency Recovery: https://www.freedesktop.org/software/systemd/man/latest/

---

## 11. Navigation

| Previous | Overview | Interactive | Linked Labs | Next |
|---|---|---|---|---|
| [← Module 15: Linux & Docker Containers](../15-Linux-and-Docker-Containers/README.md) | [Module Map](../MODULE-MAP.md) | [Diagnostic Decision Trees](../interactive/index.html#troubleshooting) | [Lab 13](../labs/13-Production-Troubleshooting/README.md) · [Lab 14](../labs/14-Capstone/README.md) | [Module 17: Interview Questions →](../17-Linux-Interview-Questions/README.md) |
