# Lab 14: Capstone — Multi-Layer Production Incident Simulation

**Difficulty:** Advanced (Capstone) | **Estimated Effort:** ~60–90 minutes *(estimate)* | **Related Modules:** [Modules 01–17](../../MODULE-MAP.md)

---

## 1. Objective & Learning Outcomes
Integrate Linux administration, permissions, networking, `systemd`, Bash scripting, and evidence-first SRE methodology to diagnose and resolve a multi-symptom incident on a disposable Linux VM, verify end-to-end recovery, and produce a blameless Root Cause Analysis (RCA).

## 2. Prerequisites & Environment Assumptions
- **Disposable `systemd`-enabled Linux VM** (VirtualBox, Multipass, UTM, or systemd WSL2). Do **not** run on a production or shared host.
- Completed Labs `00`–`13` and Modules `01`–`17`.

## 3. Concepts Covered
Evidence triage (`systemctl`, `journalctl`, `ss`, `namei -l`, `bash -n`, `df`), multi-layer fault isolation, reversible fixes, post-fix verification, and blameless RCA documentation.

## 4. Step-by-Step Incident Simulation

### Phase A — Stage the Safe Multi-Layer Fault in `/opt/capstone-demo`
```bash
# 1. Create a non-privileged demo directory and intentionally broken web check setup
$ sudo mkdir -p /opt/capstone-demo/web
$ printf 'capstone healthy\n' | sudo tee /opt/capstone-demo/web/index.html >/dev/null
# Fault 1: Remove +x traversal on /opt/capstone-demo for non-root nobody user
$ sudo chmod 640 /opt/capstone-demo
$ sudo chmod 644 /opt/capstone-demo/web/index.html

# 2. Fault 2: Create a systemd service running a local server with a wrong port/exec path
$ sudo tee /etc/systemd/system/capstone-web.service >/dev/null <<'EOF'
[Unit]
Description=Capstone Simulated App Service
After=network.target

[Service]
Type=simple
User=nobody
WorkingDirectory=/opt/capstone-demo/web
ExecStart=/usr/bin/python3 -m http.server 8095 --bind 127.0.0.1
Restart=no

[Install]
WantedBy=multi-user.target
EOF
$ sudo systemctl daemon-reload
$ sudo systemctl start capstone-web.service || true
```

### Phase B — Investigate Without Guessing (Evidence First!)
Run read-only diagnostic commands in disciplined order to uncover *every* broken layer:
```bash
# 1. Check service status & journal logs
$ systemctl status capstone-web.service --no-pager || true
$ sudo journalctl -u capstone-web.service -n 20 --no-pager

# 2. Check path traversal & permissions as nobody
$ namei -l /opt/capstone-demo/web/index.html

# 3. Check if anything is listening on 8095 & check disk/memory health
$ sudo ss -tulpn | grep 8095 || echo "Nothing listening on 8095"
$ df -hT /opt && df -i /opt && free -h
```

### Phase C — Remediate Safely & Verify Recovery
```bash
# 1. Fix traversal permissions safely (grant read+traverse without 777!)
$ sudo chmod 755 /opt/capstone-demo /opt/capstone-demo/web

# 2. Restart service and verify BOTH runtime active state AND boot enablement
$ sudo systemctl restart capstone-web.service
$ sudo systemctl enable capstone-web.service
$ systemctl status capstone-web.service --no-pager
$ sudo ss -tulpn | grep 8095
$ curl -sf http://127.0.0.1:8095/
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- Before remediation: `capstone-web.service` enters `failed` (`CHDIR` / `Permission denied`) because `User=nobody` cannot traverse `/opt/capstone-demo` (`640` root-owned without `+x` for others).
- After remediation: `systemctl is-active capstone-web` returns `active`, `is-enabled` returns `enabled`, `ss -tulpn` shows `python3` bound on `127.0.0.1:8095`, and `curl -sf http://127.0.0.1:8095/` outputs `capstone healthy`.

## 6. Blameless RCA Deliverable
Draft a concise incident summary using the template in [`labs/README.md`](../README.md):
- Impact & timeline
- Verified evidence (`journalctl`, `namei -l`, `ss`)
- Root causes (missing `+x` traversal + un-enabled unit)
- Minimal reversible fix + verification
- Preventive action items (CI permission check + `systemctl enable` verification).

## 7. Safety Warnings & Cleanup
> **Warning:** Always remove temporary services and `/opt/capstone-demo` cleanly after finishing.
```bash
$ sudo systemctl disable --now capstone-web.service
$ sudo rm -f /etc/systemd/system/capstone-web.service
$ sudo systemctl daemon-reload
$ sudo systemctl reset-failed
$ sudo rm -rf /opt/capstone-demo
```

## 8. Further Challenges & Interview Relevance
- Challenge: Write a strict-mode health-check script (`set -Eeuo pipefail`) that probes `http://127.0.0.1:8095/`, validates with `bash -n`, and exits non-zero if unavailable.
- Interview link: Integrates `systemd`, `journalctl`, `namei -l`, `ss`, `curl`, and structured RCA communication.
