# Lab 11: Linux Security & Exposure Audit

**Difficulty:** Advanced | **Estimated Effort:** ~40–50 minutes *(estimate)* | **Related Module:** [Module 14 — Linux Security](../../14-Linux-Security/README.md)

---

## 1. Objective & Learning Outcomes
Conduct a non-destructive host security posture audit (listening sockets, SSH configuration, firewall policy, MAC status, sudo policy, and key permissions) and validate SSH changes safely without causing remote lockouts.

## 2. Prerequisites & Environment Assumptions
- Disposable local Linux VM (recommended with console/snapshot access); **do not modify SSH or firewall rules on a remote host without console recovery**.

## 3. Concepts Covered
`ss -tulpn`, `sshd -t` / `sshd -T`, `ufw`/`firewalld`/`nftables`, SELinux/AppArmor MAC, key file modes (`600`), authentication log auditing.

## 4. Step-by-Step Instructions
```bash
# 1. Read-only network & SSH configuration audit
$ sudo ss -tulpn
$ sudo sshd -t && echo "sshd syntax OK"
$ sudo sshd -T | grep -E '^(port|permitrootlogin|passwordauthentication|pubkeyauthentication)'

# 2. Check host firewall and MAC framework status (by distribution)
# Ubuntu/Debian:
$ command -v ufw >/dev/null && sudo ufw status verbose || true
$ command -v aa-status >/dev/null && sudo aa-status || true
# RHEL/Rocky/AlmaLinux:
$ command -v firewall-cmd >/dev/null && sudo firewall-cmd --list-all || true
$ command -v sestatus >/dev/null && sestatus || true

# 3. Verify SSH key generation and strict file permissions in a scratch test folder
$ mkdir -p ~/lab11-sec && chmod 700 ~/lab11-sec
$ ssh-keygen -t ed25519 -N "" -f ~/lab11-sec/test_key
$ ls -l ~/lab11-sec
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- `test_key` has mode `-rw-------` (`600`) and `test_key.pub` has `-rw-r--r--` (`644`).
- `sshd -t` exits `0`; `sshd -T` prints effective runtime values (`pubkeyauthentication yes`, etc.).
- Firewall and MAC tools clearly report active policy without altering live lock-in rules.

## 6. Common Errors & Diagnosis
- **Enabling `ufw` without allowing SSH first:** Immediately drops incoming port 22 on remote VMs. Always run `sudo ufw allow 22/tcp` (scoped to trusted CIDR) and keep an active recovery console before `sudo ufw enable`.
- **SELinux/AppArmor denial mistaken for `chmod` issue:** Check `sudo ausearch -m avc -ts recent` (RHEL) or `sudo dmesg | grep apparmor` (Ubuntu).

## 7. Safety Warnings & Cleanup
> **Warning:** **Never** run `iptables -F`, `ufw disable`, `setenforce 0` permanently, or `systemctl disable sshd` on production hosts. Keep any experimental rules strictly inside a snapshot-backed disposable VM.
```bash
$ rm -rf ~/lab11-sec
```

## 8. Further Challenges & Interview Relevance
- Challenge: Inspect recent authentication events safely in `/var/log/auth.log` (Ubuntu) or `/var/log/secure` (RHEL) or `sudo journalctl -u ssh -u sshd -n 20`.
- Interview link: Covers DAC vs MAC, SSH hardening sequence, and Cloud Security Group vs host firewall layering.
