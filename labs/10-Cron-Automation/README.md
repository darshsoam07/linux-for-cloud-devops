# Lab 10: Cron Automation & Overlap Locking

**Difficulty:** Intermediate | **Estimated Effort:** ~30–40 minutes *(estimate)* | **Related Module:** [Module 13 — Cron & Automation](../../13-Cron-and-Automation/README.md)

---

## 1. Objective & Learning Outcomes
Schedule an automated task using absolute paths, test scripts under cron's minimal environment (`env -i`), protect against overlapping runs with `flock`, inspect cron logs, and restore the clean crontab safely.

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM or WSL2 with `cron` / `crond` running (`sudo systemctl status cron` or `crond`) and `flock` (`util-linux`).

## 3. Concepts Covered
5-field crontab syntax, minimal `PATH`, `env -i` debugging, `flock -n`, logging `>> log 2>&1`, safe crontab backup/cleanup.

## 4. Step-by-Step Instructions
```bash
# 1. Back up any existing crontab first
$ crontab -l > ~/crontab.bak 2>/dev/null || : > ~/crontab.bak

# 2. Create a harmless timestamp script
$ mkdir -p ~/lab10-cron
$ cat <<'EOF' > ~/lab10-cron/heartbeat.sh
#!/usr/bin/env bash
set -Eeuo pipefail
/bin/date -u "+%Y-%m-%dT%H:%M:%SZ host=$(/bin/hostname)"
EOF
$ chmod 750 ~/lab10-cron/heartbeat.sh

# 3. Simulate cron's minimal environment BEFORE scheduling
$ env -i HOME="$HOME" PATH=/usr/bin:/bin /bin/sh -c "$HOME/lab10-cron/heartbeat.sh"

# 4. Schedule harmless minute-tick entry with flock and log redirection
$ {
  cat ~/crontab.bak
  printf '* * * * * /usr/bin/flock -n %s/lab10-cron/job.lock %s/lab10-cron/heartbeat.sh >> %s/lab10-cron/job.log 2>&1\n' "$HOME" "$HOME" "$HOME"
} | crontab -
$ crontab -l

# 5. Wait ~65 seconds, verify log entries and daemon logs
$ sleep 65
$ cat ~/lab10-cron/job.log
$ sudo journalctl -u cron -u crond --since "5 minutes ago" --no-pager | tail -n 10
```

## 5. Expected Results & Verification
> **Illustrative example output:**
```text
2026-11-26T15:01:01Z host=linux-devops-lab
```
`job.log` shows a UTC timestamp once per minute while `journalctl` confirms `cron`/`crond` triggered the job cleanly.

## 6. Common Errors & Diagnosis
- **Script works interactively, fails in cron:** Missing absolute path or missing env variable (test with `env -i`).
- **WSL2 cron daemon not started:** Run `sudo service cron start` (if systemd is disabled) or enable systemd.

## 7. Safety Warnings & Cleanup
> **Warning:** **Never** run `crontab -r` casually on a server — it deletes the entire user crontab without confirmation. Always restore from your saved backup (`crontab ~/crontab.bak`).
```bash
$ crontab ~/crontab.bak
$ [[ -s ~/crontab.bak ]] || crontab -r 2>/dev/null || true
$ rm -rf ~/lab10-cron ~/crontab.bak
```

## 8. Further Challenges & Interview Relevance
- Challenge: Inspect `systemctl list-timers --all` on a systemd VM and compare timer logs vs cron logs.
- Interview link: Directly tests why scripts break in `cron` and how `flock` prevents double execution.
