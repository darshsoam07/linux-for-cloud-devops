# Module 07: Linux Users and Groups

**Difficulty:** Intermediate | **Estimated Study Time:** ~60–75 minutes *(estimate)* | **Interactive:** [Identity & Privilege Quiz](../interactive/index.html#quizzes) | **Linked Lab:** [Lab 04 — Users and Groups](../labs/04-Users-and-Groups/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Explain how the Linux kernel tracks numeric UIDs and GIDs while user-space tools resolve names via NSS (`getent`).
2. Read `/etc/passwd`, `/etc/shadow`, and `/etc/group` fields accurately.
3. Create, modify, lock, and retire accounts safely (`useradd`, `usermod -aG`, `groupadd`, `usermod -L`).
4. Distinguish authentication (PAM / SSH keys) from authorization (`sudo` / file ACLs) and edit sudoers safely with `visudo`.
5. Provision least-privilege service accounts (`nologin`) and cloud admin rules cleanly.

## Prerequisites

- [Module 06: File Permissions & ACL](../06-File-Permissions-and-ACL/README.md).

---

## 1. Introduction & Mental Model

Inside the Linux kernel, usernames like `alice` or `nginx` do not exist. Every process and file inode holds integer **UID** and **GID** numbers (`0` = `root`). User-space libraries consult `/etc/nsswitch.conf` to translate numeric IDs to names across local `/etc/passwd` / `/etc/group` files or centralized enterprise directories (LDAP, Active Directory via SSSD).

---

## 2. Core Concepts

- **UID & GID Ranges:** `0` is `root`. System/service accounts occupy low numeric ranges (commonly `1–999`, distribution-dependent); human users typically start at `1000`.
- **Primary vs Supplementary Groups:** Every user has **one primary GID** (stored in `/etc/passwd`, assigned to newly created files unless SGID overrides the directory). Users can also belong to multiple **supplementary groups** (stored in `/etc/group`) to collaborate across teams or run Docker/admin tools.
- **`/etc/passwd` (7 colon-separated fields):** `username:x:UID:GID:comment:home:shell`. Readable by all users so `ls -l` can render filenames. The `x` means password hashes live in `/etc/shadow`.
- **`/etc/shadow`:** Restricted (`0640` / `0000`, readable only by `root` or `shadow` group). Stores salted password hashes, password expiration metadata, and lock markers (`!` or `*`).
- **Service Accounts:** Daemons run under dedicated non-human accounts with shell `/usr/sbin/nologin` (or `/sbin/nologin`) so interactive logins are blocked while process isolation remains intact.

---

## 3. Internal Working / Execution Model

1. **Name Service Switch (`getent`):** When you run `id alice`, `glibc` reads `/etc/nsswitch.conf` (`passwd: files systemd sss`). Always prefer `getent passwd alice` over `grep alice /etc/passwd` because `getent` queries centralized identity backends as well as local files.
2. **Authentication vs Authorization:**
   - **Authentication:** `sshd` (via public key in `~/.ssh/authorized_keys` or PAM checking `/etc/shadow`) verifies *who you are*.
   - **Authorization:** `sudo` evaluates `/etc/sudoers` and `/etc/sudoers.d/*` to decide *which commands* you may run with elevated privileges (`visudo` runs a syntax parser before saving so a typo never locks admins out).

---

## 4. Visual Explanation

![Linux identity databases (/etc/passwd, /etc/shadow, /etc/group), NSS lookup, PAM authentication, and sudo authorization](../assets/diagrams/07-visual.svg)

*Figure: Account database structure, NSS lookup path, and separation between authentication and `sudo` authorization.*

```mermaid
flowchart LR
    U["User Login (SSH / PAM)"] -->|"Auth: Key or /etc/shadow"| SES["Session UID + Primary GID + Supp GIDs"]
    SES -->|"getent via /etc/nsswitch.conf"| DB["/etc/passwd + /etc/group / SSSD"]
    SES -->|"Elevated op: sudo cmd"| SUDO["visudo /etc/sudoers.d/*"]
    SUDO -->|Allowed| EXEC["Run command as target UID (e.g. root)"]
    SUDO -->|Denied| LOG["Logged to auth.log / secure"]
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `id` / `groups` | Print effective UID/GID & groups | `id [USER]` | Normal user | Read-only; group edits require new login/session to take effect (`newgrp` temp) |
| `getent` | Query NSS identity databases | `getent passwd alice`, `getent group sudo` | Normal user (`shadow` needs `sudo`) | Queries local files + LDAP/SSSD uniformly |
| `useradd` / `adduser` | Create user account | `sudo useradd -m -s /bin/bash alice`; service: `sudo useradd -r -s /usr/sbin/nologin svc` | `sudo` | `useradd` is low-level (`-m` needed for home dir); Debian `adduser` is interactive wrapper |
| `usermod` | Modify account & group membership | `sudo usermod -aG developers alice`, `-L` (lock), `-s` (shell) | `sudo` | **HIGH RISK:** Omitting `-a` (`usermod -G grp user`) **removes** user from all other supplementary groups (including `sudo`!) |
| `groupadd` / `gpasswd` | Create or manage groups | `sudo groupadd appops`, `sudo gpasswd -d alice appops` | `sudo` | Always verify resulting membership via `id alice` |
| `visudo` / `sudo -l` | Safely edit or inspect sudo policy | `sudo visudo -f /etc/sudoers.d/appops`, `sudo -l` | Edit: `sudo`; `-l`: user | **Risk:** Never edit `/etc/sudoers` directly with `vi`/`nano`; syntax errors break `sudo` system-wide |
| `userdel` | Remove user account | `sudo userdel alice` (`-r` removes home & mail spool) | `sudo` | **Risk:** Verify running processes & owned files (`find / -uid N`) before deleting |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** demonstrating standard `shadow-utils` / `util-linux` / `sudo` formatting.

```bash
# 1. Inspect local and NSS entries cleanly (Normal user)
$ getent passwd ubuntu
# Illustrative example output:
# ubuntu:x:1000:1000:Ubuntu:/home/ubuntu:/bin/bash

# 2. Safely create a service account with no interactive shell (Administrative)
$ sudo useradd --system --shell /usr/sbin/nologin --no-create-home metrics-agent

# 3. Safely append a supplementary group and verify (Administrative)
$ sudo groupadd -f deployers
$ sudo usermod -aG deployers alice
$ id alice
# Illustrative example output:
# uid=1001(alice) gid=1001(alice) groups=1001(alice),1005(deployers)

# 4. Inspect allowed sudo commands (Normal user)
$ sudo -l
# Illustrative example output:
# User alice may run the following commands on web-01:
#     (root) NOPASSWD: /usr/bin/systemctl restart nginx
```

**Interpretation:**
- `metrics-agent` receives a system UID and `/usr/sbin/nologin` so it can run under `systemd` (`User=metrics-agent`) without exposing an SSH shell.
- `id alice` confirms both primary group `1001(alice)` and newly appended `1005(deployers)` without wiping existing groups.

---

## 7. Distribution Differences

| Aspect | Ubuntu / Debian | RHEL / Rocky / AlmaLinux |
|---|---|---|
| **Default Admin Group** | `sudo` | `wheel` |
| **Interactive Wrapper** | `adduser` (Perl script prompting password/home) | `adduser` is a symlink to `useradd` |
| **`nologin` Path** | `/usr/sbin/nologin` | `/sbin/nologin` (or `/usr/sbin/nologin` via `/usr/sbin` symlink) |
| **Auth / `sudo` Logs** | `/var/log/auth.log` + `journalctl` | `/var/log/secure` + `journalctl` |

---

## 8. Cloud, DevOps & SRE Relevance

- **Dedicated Service Users:** Run web apps, exporters, and CI agents under distinct non-root accounts (`prometheus`, `gitlab-runner`, `www-data`) so compromise of one process does not grant access to sibling secrets.
- **Scoped `sudo` Drop-In Files:** Place automation privileges in `/etc/sudoers.d/<role>` (`chmod 440`, validated with `visudo -cf`) granting exact binaries (e.g., `/usr/bin/systemctl reload nginx`) rather than `ALL=(ALL) ALL`.
- **EC2 Cloud Account Hygiene:** Avoid sharing the default `ubuntu` or `ec2-user` private key across a team; provision individual named users or short-lived SSH certificates / AWS SSM Session Manager with centralized audit trails.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** An engineer tries to grant `bob` access to the `docker` group by running `sudo usermod -G docker bob`. Immediately afterward, `bob` loses `sudo` privileges and cannot run administrative commands.

1. **Cause:** Running `usermod -G` without `-a` (`--append`) replaced `bob`'s supplementary group list (`sudo` / `wheel` was overwritten by `docker`).
2. **Recovery:** From an existing privileged root/admin session, restore membership (`sudo usermod -aG sudo,docker bob` on Ubuntu or `wheel,docker` on RHEL) and verify with `id bob`.
3. **Note on `docker` group:** Granting `docker` group membership is effectively equivalent to root-level host access because containers can mount host filesystems. Prefer narrowly scoped admin processes or rootless Docker where feasible.

---

## 10. Hands-on Exercises

Complete [Lab 04 — Users and Groups](../labs/04-Users-and-Groups/README.md) in a disposable VM:
1. Create a temporary group `labteam` and temporary user `labuser`.
2. Add `labuser` to `labteam` using `usermod -aG`, verify via `id labuser` and `getent group labteam`.
3. Create a validated `/etc/sudoers.d/lab-readonly` rule via `sudo visudo -f` allowing only `id` or `systemctl status`, verify with `sudo -l -U labuser`, then remove all temporary accounts cleanly.

---

## 11. Interview Questions (With Answers)

1. **Why is `usermod -aG` critical compared to `usermod -G`?**
   - *Answer:* `-G` specifies the *complete* new set of supplementary groups; without `-a` (`--append`), any existing supplementary group (like `sudo` or `wheel`) is silently removed.

2. **Why should `/etc/sudoers` always be edited via `visudo` instead of `nano` or `vim` directly?**
   - *Answer:* `visudo` locks the file against concurrent edits and validates syntax before saving. A single syntax typo in `/etc/sudoers` causes `sudo` to fail completely, potentially locking out remote administrators.

3. **How do primary and supplementary groups differ?**
   - *Answer:* Each user has one primary GID (in `/etc/passwd`), which becomes the default owning group of files that user creates (unless overridden by SGID on the parent directory). Supplementary groups (in `/etc/group`) grant additional shared access.

---

## 12. Knowledge Check

1. **Which command reliably queries both local `/etc/passwd` and centralized LDAP/SSSD user records?**
   - A) `cat /etc/shadow`  B) `getent passwd <user>`  C) `who`  D) `ls -l /home`
   - **Answer: B.** `getent` resolves via `/etc/nsswitch.conf` across local and directory providers.

2. **Where are salted password hashes stored on modern Linux distributions?**
   - A) `/etc/passwd`  B) `/etc/group`  C) `/etc/shadow`  D) `/etc/sudoers`
   - **Answer: C.** `/etc/shadow` separates sensitive password hashes from world-readable `/etc/passwd`.

---

## 13. Quick Revision

- Kernel checks **numeric UID/GID**; NSS (`getent`) maps names.
- Never omit `-a` in `usermod -aG`.
- Always validate sudoers with `visudo`; verify access with `sudo -l`.
- Use `/usr/sbin/nologin` for non-interactive service accounts and retire unused human accounts promptly.

---

## 14. Official Technical References

- Linux man-pages (`passwd(5)`, `shadow(5)`, `group(5)`, `usermod(8)`, `visudo(8)`): https://man7.org/linux/man-pages/
- Ubuntu Server User Management: https://ubuntu.com/server/docs
- Red Hat Identity & Sudo Docs: https://docs.redhat.com/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 06: File Permissions & ACL](../06-File-Permissions-and-ACL/README.md) | [Module Map](../MODULE-MAP.md) | [Identity Quiz](../interactive/index.html#quizzes) | [Lab 04](../labs/04-Users-and-Groups/README.md) | [Module 08: Process Management →](../08-Process-Management/README.md) |
