# Lab 08: systemd Units & journald Logs

**Difficulty:** Intermediate | **Estimated Effort:** ~40–50 minutes *(estimate)* | **Related Module:** [Module 11 — Services, Logs & System Administration](../../11-Services-Logs-and-System-Administration/README.md)

---

## 1. Objective & Learning Outcomes
Author a minimal custom `.service` unit, execute `daemon-reload`, separate `start`/`stop` from `enable`/`disable`, inspect unit logs with `journalctl`, and clean up safely.

## 2. Prerequisites & Environment Assumptions
- **Requires a `systemd`-booted Linux VM** (or WSL2 with `systemd=true`). Standard Docker containers do NOT run `systemd` as PID 1.

## 3. Concepts Covered
`systemctl status`, `--failed`, `daemon-reload`, `start` vs `enable`, `Restart=on-failure`, `journalctl -u`.

## 4. Step-by-Step Instructions
```bash
# 1. Verify systemd is PID 1 and check any failed units
$ ps -p 1 -o pid,comm
$ systemctl --failed

# 2. Create a harmless custom systemd service unit
$ sudo tee /etc/systemd/system/lab-heartbeat.service >/dev/null <<'EOF'
[Unit]
Description=Harmless Lab Heartbeat Demo
After=network.target

[Service]
Type=simple
User=nobody
ExecStart=/bin/sh -c 'while true; do echo "lab-heartbeat ok $(date -u +%FT%TZ)"; sleep 10; done'
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

# 3. Reload systemd, start without enabling, and verify state vs boot status
$ sudo systemctl daemon-reload
$ sudo systemctl start lab-heartbeat.service
$ systemctl status lab-heartbeat.service --no-pager
$ systemctl is-enabled lab-heartbeat.service || true

# 4. Inspect logs and practice enable/disable
$ sudo journalctl -u lab-heartbeat.service -n 10 --no-pager
$ sudo systemctl enable lab-heartbeat.service
$ systemctl is-enabled lab-heartbeat.service
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- Initially `systemctl is-enabled` returns `disabled` even while `Active: active (running)`.
- After `systemctl enable`, `is-enabled` prints `enabled` and a symlink appears under `/etc/systemd/system/multi-user.target.wants/`.
- `journalctl -u lab-heartbeat` displays timestamped `lab-heartbeat ok ...` entries.

## 6. Common Errors & Diagnosis
- **`System has not been booted with systemd as init system`:** You are inside a non-systemd container or WSL1/non-systemd WSL2; switch to a full VM or enable `systemd=true`.

## 7. Safety Warnings & Cleanup
> **Warning:** Never run `systemctl disable` on `sshd` or networking units on remote VMs. Only stop/disable/remove `lab-heartbeat.service`.
```bash
$ sudo systemctl disable --now lab-heartbeat.service
$ sudo rm -f /etc/systemd/system/lab-heartbeat.service
$ sudo systemctl daemon-reload
$ sudo systemctl reset-failed
```

## 8. Further Challenges & Interview Relevance
- Challenge: Check `journalctl --disk-usage` and inspect `/etc/logrotate.conf`.
- Interview link: Directly demonstrates `start` vs `enable`, `daemon-reload`, and `journalctl` debugging.
