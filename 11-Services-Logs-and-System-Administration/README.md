# Module 11: Services, Logs and System Administration

**Difficulty:** Intermediate | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [systemd Service & Log Simulator](../interactive/index.html#services) | **Linked Lab:** [Lab 08 — systemd and Logs](../labs/08-Systemd-and-Logs/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Control `systemd` services safely (`status`, `start`, `stop`, `reload`, `restart`, `enable`, `disable`, `--failed`).
2. Distinguish **runtime state** (`start`/`stop`) from **boot-time activation** (`enable`/`disable`).
3. Author and reload custom `.service` units with dependency ordering and restart policies.
4. Query structured logs via `journalctl`, manage `logrotate` retention, and validate Nginx/Apache configs before reloading.
5. Operate `apt`, `dnf`, and `zypper` package managers responsibly in production change windows.

## Prerequisites

- [Module 02: Architecture & Boot Process](../02-Linux-Architecture-and-Boot-Process/README.md), [Module 09](../09-Memory-CPU-and-Performance/README.md), and [Module 10](../10-Linux-Networking-and-DNS/README.md).

---

## 1. Introduction & Mental Model

Modern server distributions delegate service supervision, socket activation, dependency ordering, resource accounting, and boot sequencing to **`systemd`** (PID 1). Instead of loose shell scripts spawning untracked background processes, `systemd` runs every daemon inside a dedicated cgroup and streams its `stdout`/`stderr` directly into **`systemd-journald`**.

---

## 2. Core Concepts

- **`start` vs `enable`:**
  - `systemctl start nginx` launches the service **right now** in memory (will NOT start after reboot unless enabled).
  - `systemctl enable nginx` creates a symlink in `/etc/systemd/system/<target>.wants/` so the service starts **at boot** (does NOT start it now unless `--now` is passed).
- **`reload` vs `restart`:** `reload` sends `ExecReload` (e.g., `SIGHUP`) to apply updated config without dropping connections; `restart` stops and starts the process cleanly. Always validate config (`nginx -t`, `apachectl configtest`) *before* reloading!
- **`journald` & `/var/log`:** `journalctl` queries binary indexed logs stored in `/run/log/journal` (volatile) or `/var/log/journal` (persistent). Traditional daemons or `rsyslog` also write text logs under `/var/log/` (`/var/log/syslog`, `/var/log/messages`, `/var/log/nginx/`).
- **`logrotate`:** Scheduled tool reading `/etc/logrotate.conf` and `/etc/logrotate.d/*` to compress, rotate, and expire old text logs so `/var` does not fill the root disk.
- **Web Server Basics (Nginx / Apache):** Verify listening sockets (`ss -tulpn`), local HTTP response (`curl -I http://127.0.0.1`), config syntax (`nginx -t`), and unit logs (`journalctl -u nginx`) when diagnosing 502/503/connection errors.

---

## 3. Internal Working / Execution Model

1. **Unit Precedence:** Package defaults live in `/usr/lib/systemd/system/` (or `/lib/systemd/system/`). Local admin units belong in `/etc/systemd/system/`, and partial overrides should use drop-ins (`sudo systemctl edit myservice.service` → `/etc/systemd/system/myservice.service.d/override.conf`) rather than editing vendor files directly.
2. **`daemon-reload`:** After editing any `.service` file, run `sudo systemctl daemon-reload` so `systemd` re-parses the unit definitions on disk.
3. **`journald` Disk Bounds:** Configure `SystemMaxUse=` in `/etc/systemd/journald.conf` (and verify via `journalctl --disk-usage`) so verbose failing services cannot exhaust `/var`.

---

## 4. Visual Explanation

![systemd service unit lifecycle, runtime vs boot enablement, journalctl, logrotate, and distribution differences](../assets/diagrams/11-visual.svg)

*Figure: `systemd` runtime state machine, `enable` vs `start` separation, `journalctl` / `logrotate` pipeline, and distro paths.*

```mermaid
stateDiagram-v2
    [*] --> inactive
    inactive --> activating: systemctl start
    activating --> active: ExecStart succeeds
    active --> reloading: systemctl reload
    reloading --> active: Reload OK
    active --> failed: Non-zero exit / crash
    failed --> activating: Restart=on-failure
    active --> inactive: systemctl stop
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `systemctl status` / `--failed` | Inspect unit state & recent logs | `systemctl status nginx`, `systemctl --failed` | Normal user | Read-only; always check before modifying units |
| `systemctl start/stop/restart/reload` | Control live service state | `sudo systemctl reload nginx` | `sudo` | **Risk:** Validate config (`nginx -t`) before reload/restart; stopping critical units (`sshd`, `docker`) drops sessions/workloads |
| `systemctl enable/disable` | Configure boot-time startup | `sudo systemctl enable --now nginx` | `sudo` | **HIGH RISK (`systemctl disable`):** Disabling `sshd` or networking units locks out headless VMs on next reboot |
| `systemctl daemon-reload` | Reload edited unit files | `sudo systemctl daemon-reload` | `sudo` | Required after modifying `/etc/systemd/system/*.service` |
| `journalctl` | Query structured system/unit logs | `journalctl -u nginx -n 100`, `-b`, `-p err`, `--since "1 hour ago"`, `-f` | User (`adm`/`systemd-journal`) or `sudo` | Use `--no-pager` in scripts; check `--disk-usage` during disk alerts |
| `apt` / `dnf` / `zypper` | Distribution package management | Ubuntu: `sudo apt update && sudo apt install PKG`; RHEL: `sudo dnf install PKG`; SUSE: `sudo zypper install PKG` | `sudo` | Avoid unattended major upgrades in prod without maintenance windows and snapshots |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** matching standard `systemd` (`systemctl` / `journalctl`) formatting.

```bash
# 1. Inspect unit state, runtime vs boot enablement, and recent log lines (Normal/Admin)
$ systemctl status nginx --no-pager
# Illustrative example output:
# ● nginx.service - A high performance web server and a reverse proxy server
#      Loaded: loaded (/lib/systemd/system/nginx.service; enabled; preset: enabled)
#      Active: active (running) since Tue 2026-11-26 09:00:12 UTC; 3h 14min ago
#    Main PID: 1420 (nginx)
#       Tasks: 3 (limit: 4612)
#      Memory: 6.4M
#         CPU: 184ms
#      CGroup: /system.slice/nginx.service
#              ├─1420 "nginx: master process /usr/sbin/nginx"
#              └─1421 "nginx: worker process"

# 2. Check failed units & last 30 minutes of error logs (Administrative if restricted)
$ sudo systemctl --failed
$ sudo journalctl -u nginx --since "30 minutes ago" --no-pager

# 3. Validate Nginx configuration BEFORE reloading (Administrative)
$ sudo nginx -t && sudo systemctl reload nginx
```

**Interpretation:**
- Look closely at both **`Loaded:` (`enabled`)** and **`Active:` (`active (running)`)**: a service can easily be `enabled` yet `failed`, OR `active (running)` yet `disabled` (which will silently vanish after the next host reboot!).
- Running `sudo nginx -t && sudo systemctl reload nginx` prevents a config typo from aborting a reload.

---

## 7. Distribution Differences

| Item | Ubuntu / Debian | RHEL / Rocky / AlmaLinux | SUSE (SLES / openSUSE) |
|---|---|---|---|
| **Package Manager** | `apt` / `dpkg` | `dnf` / `rpm` | `zypper` / `rpm` |
| **Apache Unit Name** | `apache2` (`/etc/apache2/`) | `httpd` (`/etc/httpd/`) | `apache2` |
| **Nginx Config Layout** | `sites-available/` + `sites-enabled/` | `/etc/nginx/conf.d/*.conf` | `/etc/nginx/conf.d/` |
| **Plain Text Syslog** | `/var/log/syslog` | `/var/log/messages` | `journalctl` / syslog |

---

## 8. Cloud, DevOps & SRE Relevance

- **Custom Unit Hardening:** Run internal apps under a dedicated `User=`, set `Restart=on-failure`, `RestartSec=5`, `NoNewPrivileges=yes`, and `LimitNOFILE=` instead of legacy `@reboot` cron hacks.
- **Centralized Log Shipping:** CloudWatch Agent, Fluent Bit, or Vector tails `/var/log/*.log` or reads `journald` directly and ships logs off-host so autoscaled or terminated instances retain audit logs.
- **Immutable Infrastructure vs Live Patching:** In immutable AMI/container workflows, bake packages at build time rather than running ad-hoc `apt upgrade` on production nodes; if patching live fleets, drain traffic behind load balancers first.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** An application service appears healthy right after deployment (`systemctl start app`), works all week, and then goes offline completely after a scheduled Sunday OS reboot.

1. **Evidence Check:** `systemctl is-enabled app` prints `disabled`; `systemctl status app` shows `Loaded: loaded (...; disabled)` and `Active: inactive (dead)`.
2. **Root Cause:** The deployment playbook started the service (`systemctl start`) but never enabled it (`systemctl enable`) for multi-user boot.
3. **Safe Fix:** Enable it (`sudo systemctl enable --now app`), verify `systemctl is-enabled app` returns `enabled`, and add a boot-persistence check to deployment tests.

---

## 10. Hands-on Exercises

Complete [Lab 08 — systemd and Logs](../labs/08-Systemd-and-Logs/README.md) in a `systemd`-enabled VM:
1. Inspect existing units with `systemctl list-units --type=service --state=running` and `systemctl --failed`.
2. Create a harmless custom unit `/etc/systemd/system/demo-heartbeat.service` running a non-privileged echo loop, run `sudo systemctl daemon-reload`, start it, inspect `journalctl -u demo-heartbeat`, then stop, disable, and remove the unit file.
3. Check `journalctl --disk-usage` and inspect `/etc/logrotate.conf`.

---

## 11. Interview Questions (With Answers)

1. **What is the difference between `systemctl start` and `systemctl enable`?**
   - *Answer:* `start` activates the unit immediately in the current runtime session without affecting future boots. `enable` creates boot target symlinks so `systemd` starts the unit automatically on subsequent boots without starting it right now. Use `enable --now` to do both.

2. **How do you investigate a service that keeps failing to start?**
   - *Answer:* Run `systemctl status SERVICE` for exit status/PID info, `journalctl -u SERVICE -n 100 --no-pager` for error messages, verify syntax (`nginx -t` / `sshd -t` / `systemd-analyze verify UNIT`), and check file permissions, port conflicts (`ss -tulpn`), and SELinux/AppArmor denials.

3. **How does `logrotate` work with running daemons like Nginx without losing logs?**
   - *Answer:* After renaming/rotating the log file, `logrotate` invokes a `postrotate` script (e.g., `kill -USR1` or `systemctl reload`) signaling the daemon to close the old file descriptor and open a fresh log file (or uses `copytruncate` if the app cannot reopen FDs).

---

## 12. Knowledge Check

1. **You edited `/etc/systemd/system/api.service`, then ran `systemctl restart api`, and `systemd` printed a warning that the unit changed on disk. What command was missed?**
   - A) `systemctl enable api`  B) `sudo systemctl daemon-reload`  C) `journalctl --flush`  D) `sudo logrotate -f`
   - **Answer: B.** `daemon-reload` reloads unit definitions into `systemd`'s runtime configuration.

2. **Which unit name does Apache HTTP Server typically use on RHEL/Rocky Linux vs Ubuntu?**
   - A) `apache2` on both  B) `httpd` on RHEL, `apache2` on Ubuntu  C) `nginx` on RHEL, `httpd` on Ubuntu  D) `httpd` on both
   - **Answer: B.** RHEL packages Apache as `httpd`; Debian/Ubuntu packages it as `apache2`.

---

## 13. Quick Revision

- `start`/`stop` = **now**; `enable`/`disable` = **at boot**; `daemon-reload` after editing unit files.
- Always test service configs (`nginx -t`, `apachectl configtest`) before `reload`.
- Query logs with `journalctl -u UNIT -b -p err`; control size via `logrotate` and `journald.conf`.
- Ubuntu = `apt`, RHEL = `dnf`, SUSE = `zypper`.

---

## 14. Official Technical References

- systemd Manuals (`systemctl(1)`, `journalctl(1)`, `systemd.unit(5)`, `systemd.service(5)`): https://www.freedesktop.org/software/systemd/man/latest/
- Ubuntu Package Management & Nginx Docs: https://ubuntu.com/server/docs
- Red Hat System Administration Docs: https://docs.redhat.com/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 10: Networking & DNS](../10-Linux-Networking-and-DNS/README.md) | [Module Map](../MODULE-MAP.md) | [systemd & Logs Simulator](../interactive/index.html#services) | [Lab 08](../labs/08-Systemd-and-Logs/README.md) | [Module 12: Bash & Shell Scripting →](../12-Bash-and-Shell-Scripting/README.md) |
