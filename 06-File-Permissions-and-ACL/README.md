# Module 06: File Permissions and ACL

**Difficulty:** Intermediate | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [Permission, Special Bits, umask & ACL Calculator](../interactive/index.html#permissions) | **Linked Lab:** [Lab 03 — Permissions & ACLs](../labs/03-Permissions/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Read and compute numeric (octal) and symbolic file modes across owner (`u`), group (`g`), and others (`o`).
2. Contrast how `r`, `w`, and `x` behave on **regular files** versus **directories**.
3. Apply `umask`, `chown`, `chgrp`, and special bits (**SUID**, **SGID**, **sticky bit**) safely.
4. Configure and interpret POSIX **Access Control Lists (ACLs)** including the **ACL mask**.
5. Diagnose `Permission denied` (`EACCES`) failures in SSH, CI/CD workspaces, and container bind mounts.

## Prerequisites

- [Module 03: Linux Filesystem & FHS](../03-Linux-Filesystem-and-FHS/README.md) and [Module 04: Commands & Text Processing](../04-Linux-Commands-and-Text-Processing/README.md).

---

## 1. Introduction & Mental Model

Every filesystem object in Linux carries ownership (one owning UID and one owning GID) plus a 12-bit permission mode stored in its inode. When a process opens a file or enters a directory, the **Linux kernel** evaluates permissions step-by-step against the process's credentials (`EUID` and group IDs) — **stopping at the first matching category**.

---

## 2. Core Concepts

### Basic Bits (`r = 4`, `w = 2`, `x = 1`)

| Bit | On a Regular File | On a Directory |
|---|---|---|
| `r` (4) | Read file contents (`cat`, `head`) | List entry names inside (`ls`) — cannot read file contents or metadata without `x` |
| `w` (2) | Modify file contents | Create, delete, or rename entries inside *(requires `x` too; deletion also obeys sticky bit)* |
| `x` (1) | Execute as a program/script | **Traverse** directory path (`cd dir`, access known file inside) |

### Special Mode Bits (`4000`, `2000`, `1000`)

- **SUID (`4000`, `u+s`, `rws` in owner field):** On an executable binary (e.g., `/usr/bin/passwd`), process runs with the file owner's effective UID. Ignored by Linux kernel on `#!` shell scripts for security.
- **SGID (`2000`, `g+s`, `rws` in group field):** On a **directory** (`chmod 2770 shared/`), new files/subdirectories created inside automatically inherit the directory's owning group rather than the creator's primary group.
- **Sticky Bit (`1000`, `+t`, `rwt` in other field):** On a shared directory (`/tmp` = `1777`), users can create files, but **only the file owner, directory owner, or root** can delete or rename another user's entry. *(Lowercase `s`/`t` means underlying `x` is set; uppercase `S`/`T` means underlying `x` is NOT set.)*

### `umask` & Default Creation Modes

- New files normally request base mode `0666` (`rw-rw-rw-`); new directories request `0777` (`rwxrwxrwx`).
- The process `umask` clears bits (`mode & ~umask`). With `umask 0022`, new files become `0644` and new directories become `0755`. With `umask 0027`, new files become `0640` and dirs `0750`.

### POSIX ACLs & ACL Mask

Traditional mode bits support only one owner, one group, and everyone else. ACLs (`getfacl` / `setfacl`) grant per-user or per-group permissions (`u:alice:r--`, `g:auditors:rx`). Note that the **ACL `mask`** caps the maximum effective permissions for all named users, the owning group, and named groups (never restricting the file owner `user::` or `other::`).

---

## 3. Internal Working / Execution Model

Kernel DAC evaluation order when process `(EUID, EGID, supp_gids)` accesses an object:
1. Verify **`x` traversal permission on every ancestor directory** (`namei -l /path/to/file` shows the whole chain).
2. If privileged (`CAP_DAC_OVERRIDE` / root), kernel allows access (subject to read-only mounts and MAC like SELinux/AppArmor).
3. If `EUID == file.uid` → check **owner (`u`) bits ONLY** and stop! *(Even if group bits allow access, an owner with `004` is denied.)*
4. Check matching **named ACL user** entries (`& acl_mask`).
5. If `file.gid` or any named ACL group matches `EGID` or `supp_gids` → check **group + matching ACL group** (`& acl_mask`) and stop.
6. Otherwise → apply **other (`o`) bits**.

---

## 4. Visual Explanation

![Linux 12-bit permission matrix, umask calculation, and kernel ACL access evaluation order](../assets/diagrams/06-visual.svg)

*Figure: 12-bit mode breakdown, file vs directory bit meanings, `umask` defaults, and kernel access evaluation sequence.*

```mermaid
flowchart TD
    A["Process requests path"] --> B{"Parent dirs all have +x?"}
    B -- No --> DENY["EACCES Permission Denied"]
    B -- Yes --> C{"EUID == file UID?"}
    C -- Yes --> D["Check Owner u bits ONLY"]
    C -- No --> E{"Named ACL user matches?"}
    E -- Yes --> F["Check ACL user & ACL mask"]
    E -- No --> G{"Group or ACL group matches?"}
    G -- Yes --> H["Check group & ACL mask"]
    G -- No --> I["Check Other o bits"]
```

![Illustrative Terminal Breakdown of ls -li permission fields](../assets/terminal/ls-la-inode-anatomy.svg)

*Figure: Column breakdown showing SGID (`drwxr-s---`) and symlink permissions (`lrwxrwxrwx`) in `ls -li`.*

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `chmod` | Change mode bits | `chmod 640 f`, `chmod u+x s.sh`, `chmod 2770 dir` | File owner or `sudo` | **HIGH RISK (`chmod -R`):** Never run `chmod -R 777` or target `/` or `/etc`; files shouldn't get `+x` blindly (`chmod -R u+rwX,go+rX` uses capital `X` for dirs only) |
| `chown` / `chgrp` | Change owner and/or group | `sudo chown alice:devs file`, `chgrp devs dir` | `sudo` (usually root) | **HIGH RISK (`chown -R`):** Breaking ownership on `/var`, `/etc`, or `/usr/bin/sudo` breaks system services/SUID |
| `umask` | Inspect or set creation mask | `umask` (numeric), `umask -S` (symbolic), `umask 027` | Current shell only | Shell builtin; persists only inside `~/.bashrc`, `/etc/profile`, or service unit |
| `getfacl` / `setfacl` | Inspect & set POSIX ACLs | `setfacl -m u:alice:rX dir`, `-d` (default), `-x` (remove), `-b` (strip all) | Owner or `sudo` | Stripping ACLs (`-b`) or running `chmod g=...` updates the ACL `mask`, altering effective ACL rights! |
| `namei -l` | Trace permissions along full path | `namei -l /srv/app/config.yml` | Normal user | Instant way to spot a missing `+x` on a parent directory |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** demonstrating standard GNU coreutils `chmod`, `umask`, and `acl` (`getfacl`/`setfacl`) behavior.

```bash
# 1. Inspect umask and file creation defaults (Normal user in /tmp)
$ umask
# Illustrative example output:
# 0022

# 2. Apply SGID to a team directory and verify effective ACL mask (Normal user on own files)
$ mkdir -p /tmp/perm-lab/shared
$ chmod 2770 /tmp/perm-lab/shared
$ touch /tmp/perm-lab/shared/release.yml
$ chmod 640 /tmp/perm-lab/shared/release.yml
$ setfacl -m u:bob:r /tmp/perm-lab/shared/release.yml
$ getfacl /tmp/perm-lab/shared/release.yml
# Illustrative example output:
# # file: /tmp/perm-lab/shared/release.yml
# # owner: alice
# # group: alice
# user::rw-
# user:bob:r--
# group::r--
# mask::r--
# other::---
```

**Interpretation:**
- `chmod 2770` sets `drwxrws---`, so group members can enter and create files, others (`---`) have zero access, and new files inherit the directory's group.
- In `getfacl`, `ls -l` will show a trailing `+` (`-rw-r-----+`) whenever extended ACL entries exist, and the group column displays the **ACL `mask`**, not merely `group::`.

---

## 7. Distribution & Tooling Differences

- **Capital `X` (`chmod -R a+rX`):** Works across GNU and POSIX tools to add execute permission *only* to directories and files that already have an execute bit set — vastly safer than `chmod -R +x`.
- **ACL Utilities Availability:** Ubuntu minimal or Alpine containers may omit the `acl` package (`getfacl`/`setfacl`). Install `acl` via `apt`/`dnf` when needed, and verify the filesystem is mounted with ACL support (enabled by default on modern `ext4` and `xfs`).

---

## 8. Cloud, DevOps & SRE Relevance

- **SSH Private Key Permissions (`600`/`400`):** OpenSSH refuses to authenticate with a private key (`~/.ssh/id_ed25519` or `.pem`) if group or others can read it (`UNPROTECTED PRIVATE KEY FILE!`). Set `chmod 600 ~/.ssh/key.pem`, `chmod 700 ~/.ssh`, and `chmod 600 ~/.ssh/authorized_keys`.
- **Container Bind-Mount UID/GID Mismatches:** Mounting `-v /host/data:/app/data` maps host numeric UID/GID directly into the container. If the container runs as UID `101` (`nginx`) while `/host/data` is owned by UID `1000` with mode `700`, writes fail with `Permission denied`. Align numeric UID/GID or group permissions cleanly — never resort to `chmod 777`.
- **CI/CD Shared Runner Cache Directories:** Use SGID (`2775` / `2770`) plus default ACLs (`setfacl -d -m g:runners:rwx`) so artifacts created by one step remain readable by sibling steps.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** An engineer updates Nginx root files under `/srv/www/site/index.html` (`-rw-r--r--` owned by `deploy:www-data`), yet Nginx (`www-data`) returns `403 Forbidden (Permission denied)`.

1. **Evidence Check:** Run `namei -l /srv/www/site/index.html` and check SELinux/AppArmor logs (`ausearch` / `dmesg`).
2. **Root Cause Found:** `/srv/www` has mode `0700` owned by `deploy:deploy` — `www-data` lacks **`+x` traversal** on the parent directory `/srv/www`!
3. **Safe Fix:** Set group traversal (`sudo chgrp www-data /srv/www && sudo chmod 750 /srv/www`) rather than making files world-writable.

---

## 10. Hands-on Exercises

Complete [Lab 03 — File Permissions & ACLs](../labs/03-Permissions/README.md):
1. Practice converting `754` (`rwxr-xr--`), `750` (`rwxr-x---`), `640` (`rw-r-----`), and `600` (`rw-------`) in the [Interactive Permission Calculator](../interactive/index.html#permissions).
2. Test `umask 0027` in a disposable `/tmp` sandbox and observe newly created file vs directory modes.
3. Configure SGID + a read-only named-user ACL and test effective mask changes.

---

## 11. Interview Questions (With Answers)

1. **Explain `755`, `644`, and `600`, and give one real use case for each.**
   - *Answer:* `755` (`rwxr-xr-x`: owner full, group/other read+exec) — standard executable binaries and public directories; `644` (`rw-r--r--`: owner rw, group/other read) — non-secret config files and static web assets; `600` (`rw-------`: owner rw only) — SSH private keys and credential files.
   - *Follow-up:* What does `754` translate to symbolically? *(`rwxr-xr--` — owner `rwx`, group `r-x`, others `r--`.)*

2. **A file has permissions `004` (`----r--r--`), owned by `alice:devs`. Can `alice` read it?**
   - *Answer:* **No.** Because `alice`'s EUID matches the file owner (`u`), the kernel stops at the owner class (`---`) and does not fall through to group or other.

3. **How does `x` on a directory differ from `r` on a directory?**
   - *Answer:* `r` lets you list filenames inside (`ls`); `x` lets you traverse into the directory (`cd`) and access inodes/files inside when you know their names.

---

## 12. Knowledge Check

1. **What octal mode corresponds to `rwxr-xr--`?**
   - A) `755`  B) `754`  C) `654`  D) `744`
   - **Answer: B.** `rwx` = `4+2+1=7`, `r-x` = `4+0+1=5`, `r--` = `4+0+0=4`.

2. **With `umask 0027`, what default permissions does a newly created regular file (base `0666`) receive?**
   - A) `0750`  B) `0644`  C) `0640`  D) `0600`
   - **Answer: C.** `0666 & ~0027` clears group write (`2`) and all other bits (`7`), yielding `0640`.

---

## 13. Quick Revision

- `r=4`, `w=2`, `x=1`; `SUID=4`, `SGID=2`, `Sticky=1`.
- Directory `x` = traverse; Directory `w` + sticky (`1777`) restricts delete/rename to file/dir owner or root.
- Kernel stops at the **first matching credential class** (owner → ACL user → group/ACL group masked → other).
- Always run `namei -l PATH` to debug `Permission denied`; never use `chmod 777`.

---

## 14. Official Technical References

- Linux man-pages (`chmod(1)`, `chown(1)`, `umask(2)`, `acl(5)`, `namei(1)`): https://man7.org/linux/man-pages/
- GNU Coreutils File Permissions: https://www.gnu.org/software/coreutils/manual/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 05: Rapid Revision](../05-Linux-Basics-Rapid-Revision/README.md) | [Module Map](../MODULE-MAP.md) | [Permission & ACL Calculator](../interactive/index.html#permissions) | [Lab 03](../labs/03-Permissions/README.md) | [Module 07: Users & Groups →](../07-Linux-Users-and-Groups/README.md) |
