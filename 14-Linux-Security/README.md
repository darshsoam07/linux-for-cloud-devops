# Module 14: Linux Security

**Difficulty:** Advanced | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [SSH & Firewall Reasoning Explorer](../interactive/index.html#security) | **Linked Lab:** [Lab 11 — Linux Security](../labs/11-Linux-Security/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Apply defense-in-depth across Cloud Security Groups, host firewalls, SSH, least privilege, DAC, and MAC.
2. Harden OpenSSH safely without locking yourself out of remote hosts (`sshd -t`, dual-session testing).
3. Compare host firewall tooling (`ufw`, `firewalld`, `nftables`) and separate guest firewall rules from AWS Security Groups.
4. Contrast Discretionary Access Control (**DAC**) with Mandatory Access Control (**SELinux** / **AppArmor**) and inspect denials safely instead of disabling MAC.
5. Apply cloud security essentials including package patching, audit logs, and AWS **IMDSv2** enforcement.

## Prerequisites

- [Module 06](../06-File-Permissions-and-ACL/README.md), [Module 07](../07-Linux-Users-and-Groups/README.md), [Module 10](../10-Linux-Networking-and-DNS/README.md), and [Module 11](../11-Services-Logs-and-System-Administration/README.md).

---

## 1. Introduction & Mental Model

Linux security works like concentric vault doors (**defense in depth**): if one layer is misconfigured (e.g., an overly permissive Security Group or an exposed service port), the next layer (`ufw`/`nftables`, SSH key auth, non-root service UID, SELinux/AppArmor confinement) limits blast radius.

Never trade away an entire security layer (such as `chmod 777`, `iptables -F`, or permanently disabling SELinux/AppArmor) to silence an error. Diagnose which layer blocked the action and adjust the narrowest policy needed.

---

## 2. Core Concepts

- **Least Privilege:** Run services under dedicated `nologin` UIDs, avoid shared root logins, scope `sudo` rules via `visudo`, and keep secrets/keys readable only by the owning service user (`600` / `400`).
- **OpenSSH Hardening (`/etc/ssh/sshd_config` + `/etc/ssh/sshd_config.d/*.conf`):**
  - Prefer `ed25519` key authentication over passwords (`PasswordAuthentication no`, `PermitRootLogin no`).
  - **Lockout Rule:** Confirm working key-based login and `sudo` access in a *second* terminal while keeping your first session open, and validate syntax with `sudo sshd -t` before reloading `sshd`!
- **Host Firewalls (`netfilter`):** Kernel packet filtering managed via `nftables` directly or frontends: `ufw` (Ubuntu) and `firewalld` (RHEL/Rocky).
  - **Cloud Security Group vs Host Firewall:** Cloud Security Groups filter outside the VM at the hypervisor/virtual fabric; host firewalls filter inside the guest kernel. One does not replace the other.
- **DAC vs MAC (SELinux & AppArmor):**
  - **DAC (`chmod`/`chown`/ACL):** File owner decides access; any process running as that owner (or `root`) inherits those permissions.
  - **MAC (`SELinux` on RHEL/Rocky; `AppArmor` on Ubuntu):** Kernel policy constrains what even a compromised daemon or `root` process is allowed to open, bind, or execute (`httpd_t` cannot read `/home` user files even if DAC mode is `777`).

---

## 3. Internal Working / Execution Model

1. **Packet Filtering:** Incoming packets traverse Cloud NACL/Security Group first, then enter the Linux kernel `netfilter` hook chain (`nftables`), where default-deny (`DROP`) policies block any port not explicitly permitted (such as TCP 22 for admin CIDRs and TCP 443 for web traffic).
2. **MAC Enforcement:** During file/socket syscalls, Linux Security Modules (LSM hooks) evaluate DAC first, then verify SELinux type labels (`ls -Z`, `ps -eZ`) or AppArmor path profiles (`aa-status`). If DAC passes (`0644`) yet `Permission denied` persists, check MAC denials before touching permissions!

---

## 4. Visual Explanation

![Concentric Linux defense-in-depth security layers from Cloud SG and host firewall to SSH, sudo, DAC, and MAC](../assets/diagrams/14-visual.svg)

*Figure: Layered Linux host defense-in-depth, Cloud SG vs host firewall boundary, IMDSv2 protection, and lockout-safe hardening.*

```mermaid
flowchart TD
    PKT["Inbound Request"] --> SG{"Cloud SG & NACL Allow?"}
    SG -- No --> DRP1["Dropped at VPC fabric"]
    SG -- Yes --> FW{"Host Firewall (ufw/firewalld/nft) Allow?"}
    FW -- No --> DRP2["Dropped by kernel netfilter"]
    FW -- Yes --> SSH{"Auth OK (SSH Key / TLS)?"}
    SSH -- No --> DENY["Logged in auth.log / secure"]
    SSH -- Yes --> MAC{"DAC + MAC (SELinux/AppArmor) Allow?"}
    MAC -- No --> LOG["EACCES + audit denial"]
    MAC -- Yes --> OK["Authorized execution"]
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `sshd -t` | Validate OpenSSH config syntax | `sudo sshd -t`, `sudo sshd -T` (effective config) | `sudo` | Always run before `systemctl reload ssh`/`sshd`; keeps you from breaking SSH daemon |
| `ufw` (Ubuntu) | Manage Uncomplicated Firewall | `sudo ufw status verbose`, `sudo ufw allow 22/tcp`, `sudo ufw enable` | `sudo` | **HIGH RISK:** Enabling `ufw` without allowing SSH (`22/tcp`) first severs remote management immediately! |
| `firewall-cmd` (RHEL) | Manage `firewalld` zones/rules | `sudo firewall-cmd --list-all`, `--permanent --add-service=https`, `--reload` | `sudo` | Rules without `--permanent` vanish on reload/reboot; `--permanent` needs `--reload` to apply now |
| `nft` / `iptables` | Low-level netfilter inspection | `sudo nft list ruleset` | `sudo` | **HIGH RISK (`iptables -F`):** Flushing rules on a default-DROP chain locks out SSH instantly! |
| `sestatus` / `aa-status` | Inspect SELinux or AppArmor status | RHEL: `sestatus`, `ausearch -m avc -ts recent`; Ubuntu: `sudo aa-status` | User / `sudo` | Use `setenforce 0` (Permissive) only briefly to test SELinux hypothesis — then fix labels with `restorecon` / `semanage` |
| `ss -tulpn` / `last` | Audit exposure & login history | `sudo ss -tulpn`, `last -n 10`, `sudo lastb` (failed logins) | `sudo` for full audit | Verifies only expected daemons listen externally |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** demonstrating read-only security auditing commands. Never run firewall rule resets or SSH lockouts against production or non-recoverable remote hosts.

```bash
# 1. Audit listening network exposure and firewall state (Administrative)
$ sudo ss -tulpn
# Illustrative example output:
# tcp LISTEN 0 128 0.0.0.0:22 0.0.0.0:* users:(("sshd",pid=912,fd=3))
# tcp LISTEN 0 511 0.0.0.0:443 0.0.0.0:* users:(("nginx",pid=1420,fd=6))

# Ubuntu firewall check:
$ sudo ufw status verbose
# Illustrative example output:
# Status: active
# Default: deny (incoming), allow (outgoing), disabled (routed)
# To                         Action      From
# --                         ------      ----
# 22/tcp                     ALLOW IN    10.0.0.0/8
# 443/tcp                    ALLOW IN    Anywhere

# 2. Safe SSH configuration syntax check before reload (Administrative)
$ sudo sshd -t && echo "sshd config valid"
```

**Interpretation:**
- Only TCP `22` (restricted to internal/bastion CIDR `10.0.0.0/8`) and TCP `443` are exposed externally, with default incoming policy set to `deny`.
- Running `sshd -t` catches invalid directives before reloading `sshd`.

---

## 7. Distribution Differences

| Security Layer | Ubuntu / Debian | RHEL / Rocky / AlmaLinux |
|---|---|---|
| **SSH Service Unit** | `ssh.service` (or `ssh.socket` activation on newer Ubuntu) | `sshd.service` |
| **Default Firewall Tool** | `ufw` (or `nftables`) | `firewalld` (over `nftables`) |
| **Default MAC Engine** | AppArmor (`aa-status`, `/etc/apparmor.d/`) | SELinux (`sestatus`, `/etc/selinux/config`, `ausearch`) |
| **Auth / Security Logs** | `/var/log/auth.log` | `/var/log/secure` & `/var/log/audit/audit.log` |

---

## 8. Cloud, DevOps & SRE Relevance

- **AWS EC2 IMDSv2 (`HttpTokens=required`):** Legacy IMDSv1 (`http://169.254.169.254/latest/meta-data/`) allowed simple HTTP `GET` requests, enabling SSRF bugs in web apps to steal IAM instance credentials. Enforcing **IMDSv2** requires a session token via HTTP `PUT` with a TTL header (`X-aws-ec2-metadata-token-ttl-seconds`), blocking simple SSRF credential theft.
- **Zero-Exposure Bastions / SSM:** Instead of exposing TCP 22 to `0.0.0.0/0`, restrict SSH to VPN/bastion CIDRs or use AWS Systems Manager (SSM) Session Manager / Tailscale / WireGuard.
- **Unattended Security Updates & Patching:** Track security advisories (`unattended-upgrades` on Ubuntu or `dnf updateinfo` on RHEL), patch kernels in rolling cohorts behind health checks, and never bake static SSH private keys or `.env` secrets into AMIs or Docker images.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** After moving Nginx's static site directory from `/usr/share/nginx/html` to `/srv/custom-web` on a Rocky Linux (SELinux enforcing) server, `curl http://127.0.0.1` returns `403 Forbidden` even though DAC permissions are `755`/`644` owned by `root:root`.

1. **Evidence Check:** `namei -l /srv/custom-web/index.html` confirms DAC traversal/read is completely open. Next check `ls -Z /srv/custom-web` and `sudo ausearch -m avc -ts recent`.
2. **Root Cause:** `/srv/custom-web` carries context `var_t` instead of `httpd_sys_content_t`, so SELinux blocks Nginx (`httpd_t`) from reading it.
3. **Safe Fix:** Keep SELinux `Enforcing`! Label the directory properly (`sudo semanage fcontext -a -t httpd_sys_content_t "/srv/custom-web(/.*)?" && sudo restorecon -Rv /srv/custom-web`) and verify HTTP 200.

---

## 10. Hands-on Exercises

Complete [Lab 11 — Linux Security](../labs/11-Linux-Security/README.md) in a disposable VM:
1. Perform a read-only security posture audit: `ss -tulpn`, `sudo ufw status` (or `firewall-cmd --list-all`), `sestatus` / `aa-status`, `sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'`.
2. Verify permissions on `~/.ssh` (`700`) and any test key (`600`).
3. Propose three least-privilege hardening changes and document rollback steps before touching any rules.

---

## 11. Interview Questions (With Answers)

1. **What is the difference between Discretionary Access Control (DAC) and Mandatory Access Control (MAC)?**
   - *Answer:* Under DAC (`chmod`/`chown`/ACLs), resource owners control permissions and privileged processes (`root`) usually bypass checks. Under MAC (SELinux/AppArmor), the kernel enforces system-wide security policies/labels that restrict processes even if DAC allows access or the process runs as `root`.

2. **Why is disabling SELinux or AppArmor when a service gets `Permission denied` a bad practice?**
   - *Answer:* Disabling MAC removes confinement across every daemon on the server instead of fixing the single missing label (`restorecon` / `semanage`) or AppArmor profile rule. Test briefly in Permissive/Complain mode only to confirm diagnosis, fix the policy, and stay Enforcing.

3. **Are AWS Security Groups a substitute for a Linux host firewall?**
   - *Answer:* **No.** Security Groups protect the VM externally at the VPC fabric (and are shared across instances in a group), whereas a host firewall (`ufw`/`nftables`/`firewalld`) protects against lateral host-to-host exposure, local interface binding mistakes, and egress/loopback controls.

---

## 12. Knowledge Check

1. **Which sequence prevents locking yourself out when disabling SSH password authentication?**
   - A) Edit `/etc/ssh/sshd_config`, reboot immediately  B) Verify key login works, validate with `sudo sshd -t`, reload `sshd` while keeping session #1 open, test session #2  C) Run `iptables -F` first  D) Delete `~/.ssh/authorized_keys`
   - **Answer: B.** Validating syntax (`sshd -t`) and keeping an active verified session prevents remote lockouts.

2. **Which AWS EC2 feature mitigates SSRF attacks targeting instance IAM credentials?**
   - A) `chmod 777`  B) Enforcing IMDSv2 (`HttpTokens=required`)  C) Disabling `sshd`  D) Opening UDP 53
   - **Answer: B.** IMDSv2 requires a session token obtained via an HTTP `PUT` request.

---

## 13. Quick Revision

- Defense in depth: Cloud SG → Host Firewall → SSH Keys → Least-Privilege `sudo` → DAC → SELinux/AppArmor MAC → Audit/Patching.
- Keep session #1 open + `sudo sshd -t` before any SSH change; keep SSH allowed before `ufw enable`.
- On RHEL SELinux blocks, inspect `ausearch -m avc` + `restorecon` rather than disabling SELinux.

---

## 14. Official Technical References

- Ubuntu Server Security, UFW & AppArmor Docs: https://ubuntu.com/server/docs
- Red Hat SELinux & Firewalld Documentation: https://docs.redhat.com/
- AWS EC2 Instance Metadata Service (IMDSv2): https://docs.aws.amazon.com/
- OpenSSH `sshd_config(5)` & `nft(8)` man-pages: https://man7.org/linux/man-pages/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 13: Cron & Automation](../13-Cron-and-Automation/README.md) | [Module Map](../MODULE-MAP.md) | [SSH & Firewall Explorer](../interactive/index.html#security) | [Lab 11](../labs/11-Linux-Security/README.md) | [Module 15: Linux & Docker Containers →](../15-Linux-and-Docker-Containers/README.md) |
