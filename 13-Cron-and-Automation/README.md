# Module 13: Cron and Automation

**Difficulty:** Intermediate | **Estimated Study Time:** ~60–75 minutes *(estimate)* | **Interactive:** [Cron Expression Builder](../interactive/index.html#cron) | **Linked Lab:** [Lab 10 — Cron Automation](../labs/10-Cron-Automation/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Read and write standard 5-field `crontab` schedules (`minute hour day-of-month month day-of-week`) accurately.
2. Explain why commands that work interactively often fail inside `crond` (minimal `PATH`, `/bin/sh`, missing env, `%` escaping).
3. Prevent overlapping concurrent job runs using `flock` and make jobs idempotent and observable.
4. Compare traditional `cron` with `systemd` timers (`.timer` + `.service`) and CI/CD scheduled workflows.

## Prerequisites

- [Module 11: Services & Logs](../11-Services-Logs-and-System-Administration/README.md) and [Module 12: Bash & Shell Scripting](../12-Bash-and-Shell-Scripting/README.md).

---

## 1. Introduction & Mental Model

Cron (`crond` / `cron`) wakes up every minute, inspects user and system crontabs, and spawns matching commands in a **minimal non-interactive shell environment** — NOT your interactive login shell (`~/.bashrc`). Almost every mysterious "cron didn't run" bug comes down to one of four things: wrong `$PATH`, unredirected errors, unescaped `%` characters in `date +%F`, or overlapping slow runs.

---

## 2. Core Concepts

- **The 5 Crontab Time Fields:** `minute (0–59)  hour (0–23)  day-of-month (1–31)  month (1–12)  day-of-week (0–7, where 0 and 7 are Sunday)`.
- **Special Operators:** `*` (every), `,` (list: `0,30`), `-` (range: `1-5`), `/` (step: `*/5`). Common macros: `@daily` (`0 0 * * *`), `@hourly`, `@reboot`.
- **Day-of-Month vs Day-of-Week Trap:** When **both** day-of-month and day-of-week are non-`*` (e.g., `0 2 15 * 5`), `cron` executes when **EITHER** matches (logical **OR**, not AND!).
- **Cron Execution Environment:** Uses `/bin/sh` (`dash` on Ubuntu) and minimal `PATH` (typically `/usr/bin:/bin`). Commands in `/usr/local/bin` or Python virtualenvs fail unless referenced by absolute path or explicitly declared via `PATH=...` at the top of the crontab.
- **Unescaped `%` Pitfall:** Inside a crontab command line, unescaped `%` is treated as a **newline** (passing subsequent text to `stdin`). Escape `%` as `\%` inside crontab entries (`date +\%Y-\%m-\%d`), or better yet, keep logic inside a standalone script file and invoke the script!
- **`systemd` Timers:** Pairs a `.timer` unit (`OnCalendar=`, `Persistent=true`) with a `.service` unit, giving dependency ordering (`After=network-online.target`), CPU/RAM cgroup limits, and `journalctl` logging natively.

---

## 3. Internal Working / Execution Model

1. **System vs User Crontabs:**
   - User crontabs (`crontab -e`, stored in `/var/spool/cron/...`) have **5 time fields + command**.
   - System crontabs (`/etc/crontab` and `/etc/cron.d/*`) have **5 time fields + `username` + command** (6 fields before the command!). Putting a username into a user crontab makes `cron` try to execute `root` as a command.
2. **Overlap Prevention (`flock`):** If a backup scheduled every 5 minutes takes 7 minutes during peak load, two copies collide unless wrapped with `flock -n /tmp/backup.lock /usr/local/bin/backup.sh`.

---

## 4. Visual Explanation

![Cron 5-field syntax, minimal crond environment traps, flock overlap prevention, and systemd timers](../assets/diagrams/13-visual.svg)

*Figure: 5-field schedule breakdown, interactive vs `crond` environment contrast, `flock` locking, and `systemd` timer advantages.*

```mermaid
flowchart LR
    CLK["crond minute tick"] --> MATCH{"Time fields match?"}
    MATCH -- No --> WAIT["Sleep until next minute"]
    MATCH -- Yes --> ENV["Minimal env (/bin/sh, basic PATH)"]
    ENV --> LOCK{"flock -n lockfile acquired?"}
    LOCK -- Busy --> SKIP["Exit quietly / log overlap"]
    LOCK -- Acquired --> RUN["Run script -> log stdout/stderr & $?"]
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `crontab -l` / `-e` | List or edit own user crontab | `crontab -l`, `crontab -e`, `sudo crontab -l -u app` | Own user; other users need `sudo` | **HIGH RISK (`crontab -r`):** `crontab -r` deletes your ENTIRE crontab without confirmation (`-i` prompts); back up via `crontab -l > cron.bak` first! |
| `flock` | File lock preventing concurrent runs | `flock -n /run/lock/job.lock /usr/local/bin/job.sh` | Write perm on lockfile | Use `-n` (non-blocking fail) or `-w 10` (wait 10 s); avoid stale manual PID-file races |
| `systemctl list-timers` | Inspect active `systemd` timers | `systemctl list-timers --all` | Normal user | Shows `NEXT`, `LEFT`, `LAST`, `PASSED`, and target `.service` |
| `timedatectl` | Check host timezone & NTP sync | `timedatectl` | Normal user | Cron schedules interpret hours in host local timezone (`UTC` recommended on servers) |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Examples below are **illustrative examples** matching standard Vixie/Cronie `crontab` and `systemd` timer syntax.

```bash
# 1. Inspect current user crontab and host timezone (Normal user)
$ timedatectl status | grep -E 'Time zone|synchronized'
$ crontab -l
# Illustrative crontab example:
# SHELL=/bin/bash
# PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
# */5 * * * * /usr/bin/flock -n /tmp/health-check.lock /usr/local/bin/health-check.sh >> /var/log/health-check.log 2>&1

# 2. Verify cron execution in logs (Administrative on Ubuntu vs RHEL)
# Ubuntu/Debian:
$ sudo grep CRON /var/log/syslog | tail -n 10
# RHEL/Rocky:
$ sudo grep CRON /var/log/cron | tail -n 10
# systemd journal (both):
$ sudo journalctl -u cron -u crond --since "1 hour ago" --no-pager
```

**Interpretation:**
- Explicitly setting `SHELL=/bin/bash` and `PATH=...` removes ambiguity across distros.
- Redirecting `>> /var/log/health-check.log 2>&1` (paired with a `logrotate` config!) captures failures cleanly rather than dropping stderr or spamming `/var/spool/mail`.

---

## 7. Distribution Differences

| Aspect | Ubuntu / Debian | RHEL / Rocky / AlmaLinux |
|---|---|---|
| **Daemon / Unit Name** | `cron` (`cron.service`) | `crond` (`crond.service`) |
| **Cron Execution Log** | `/var/log/syslog` (`journalctl -u cron`) | `/var/log/cron` (`journalctl -u crond`) |
| **User Crontab Spool** | `/var/spool/cron/crontabs/<user>` | `/var/spool/cron/<user>` |

---

## 8. Cloud, DevOps & SRE Relevance

- **Timezone Discipline:** Schedule server jobs with hosts standardized on **UTC** so Daylight Saving Time switches never double-run (`02:30`) or skip (`02:30`) billing/backup jobs!
- **Dead-Man's-Switch Monitoring:** Cron logs that "didn't fail" might simply never have started (`crond` stopped, disk full, lock stuck). Have critical jobs ping an internal heartbeat endpoint or update a Prometheus metric timestamp on exit `0`.
- **Cron vs Distributed Runners:** Host-local cron creates a single point of failure (if the EC2 node terminates, the job doesn't run; if 5 autoscaled nodes all run the same crontab, 5 copies collide!). Move fleet-wide tasks to CI schedules, Kubernetes `CronJob`, or cloud EventBridge schedulers.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** A nightly script `/usr/local/bin/sync-reports.sh` works cleanly when tested in SSH, but fails silently at `02:00` via `cron` with `aws: command not found` and leaves `sync-reports.sh` broken across overlapping runs.

1. **Evidence Check:** Run `sudo journalctl -u cron -u crond --since "02:00"` and test inside cron's minimal environment: `env -i HOME="$HOME" PATH=/usr/bin:/bin /bin/sh -c '/usr/local/bin/sync-reports.sh'`.
2. **Root Cause:** `aws` resided in `/usr/local/bin/aws` (outside cron's default `/usr/bin:/bin`), and no `flock` guard prevented overlapping executions.
3. **Safe Fix:** Reference `/usr/local/bin/aws` explicitly inside the script (or export `PATH`), wrap the crontab entry with `flock -n`, log stdout+stderr, and rotate the log.

---

## 10. Hands-on Exercises

Complete [Lab 10 — Cron Automation](../labs/10-Cron-Automation/README.md):
1. Back up your current crontab (`crontab -l > ~/cron.bak 2>/dev/null || true`).
2. Write a harmless timestamp-logging script in `~/cron-demo.sh` using absolute paths and `set -Eeuo pipefail`.
3. Schedule it every minute or 5 minutes with `flock -n` logging to `~/cron-demo.log`, verify execution, test the [Interactive Cron Builder](../interactive/index.html#cron), then remove the test entry and files cleanly.

---

## 11. Interview Questions (With Answers)

1. **Why can a command work interactively in your terminal yet fail when scheduled in `cron`?**
   - *Answer:* `cron` executes commands in a non-interactive `/bin/sh` environment without `~/.bashrc`/`~/.profile`, using a restricted `$PATH` (often `/usr/bin:/bin`), different working directory (`$HOME`), and unescaped `%` parsing in crontab lines.

2. **What are the five fields of a user crontab, and what happens if both Day-of-Month and Day-of-Week are specified?**
   - *Answer:* `minute hour day-of-month month day-of-week`. Specifying both Day-of-Month and Day-of-Week triggers execution when **either** matches (logical OR), not both!

3. **When do you prefer a `systemd` timer over `cron`?**
   - *Answer:* When you need service dependency ordering (`After=network-online.target`), `Persistent=true` catch-up after downtime, cgroup CPU/RAM limits, or unified `journalctl` logging.

---

## 12. Knowledge Check

1. **What does the schedule `30 4 * * 1-5` mean?**
   - A) Every 30 minutes past hour 4 on weekends  B) At 04:30 Monday through Friday  C) On days 1–5 of April at 00:30  D) Every 4 hours and 30 minutes
   - **Answer: B.** Minute `30`, hour `04`, any day-of-month, any month, weekdays `1–5` (Mon–Fri).

2. **Which command prevents a slow periodic cron job from running multiple overlapping instances?**
   - A) `crontab -r`  B) `flock -n`  C) `nice -n 19`  D) `nohup`
   - **Answer: B.** `flock -n` acquires an exclusive non-blocking file lock and exits immediately if a prior run still holds it.

---

## 13. Quick Revision

- 5 fields: `min hr dom mon dow`; avoid combining `dom` and `dow` unless OR semantics are intended.
- Always use absolute paths, quote scripts, redirect `>> log 2>&1`, escape `%` (`\%`), and wrap slow jobs with `flock -n`.
- Never run `crontab -r` casually; always inspect with `crontab -l` first.
- Ubuntu logs = `cron` (`/var/log/syslog`), RHEL = `crond` (`/var/log/cron`).

---

## 14. Official Technical References

- Linux man-pages (`crontab(5)`, `crontab(1)`, `flock(1)`): https://man7.org/linux/man-pages/
- systemd Timers (`systemd.timer(5)`): https://www.freedesktop.org/software/systemd/man/latest/systemd.timer.html

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 12: Bash & Shell Scripting](../12-Bash-and-Shell-Scripting/README.md) | [Module Map](../MODULE-MAP.md) | [Cron Expression Builder](../interactive/index.html#cron) | [Lab 10](../labs/10-Cron-Automation/README.md) | [Module 14: Linux Security →](../14-Linux-Security/README.md) |
