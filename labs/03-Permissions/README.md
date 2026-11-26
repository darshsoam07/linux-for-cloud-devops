# Lab 03: File Permissions, umask, SGID & POSIX ACLs

**Difficulty:** Intermediate | **Estimated Effort:** ~40–50 minutes *(estimate)* | **Related Module:** [Module 06 — File Permissions & ACL](../../06-File-Permissions-and-ACL/README.md)

---

## 1. Objective & Learning Outcomes
Apply numeric and symbolic `chmod`, verify `umask` defaults for files vs directories, configure SGID group inheritance, and assign/verify POSIX ACLs including the ACL `mask`.

## 2. Prerequisites & Environment Assumptions
- [Lab 02](../02-Filesystem/README.md) completed; `acl` package installed (`sudo apt install -y acl` or `sudo dnf install -y acl`).

## 3. Concepts Covered
Octal/symbolic modes, `umask`, SGID on directories (`2770`), `getfacl`/`setfacl`, ACL `mask`, `namei -l`.

## 4. Step-by-Step Instructions
```bash
# 1. Isolated permissions workspace
$ mkdir -p ~/lab03-perms/shared && cd ~/lab03-perms

# 2. Test umask default creation modes inside a subshell (safe, temporary)
$ ( umask 0027 && touch app.cfg && mkdir sub && ls -ld app.cfg sub )

# 3. Apply least-privilege modes and SGID
$ chmod 2770 shared
$ printf 'secret=demo\n' > shared/secret.env
$ chmod 640 shared/secret.env
$ ls -ld shared shared/secret.env

# 4. Grant read-only ACL to current user or test user and inspect mask
$ setfacl -m u:"$(id -un)":r shared/secret.env
$ getfacl shared/secret.env
$ namei -l "$PWD/shared/secret.env"
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- Inside the `umask 0027` subshell, `app.cfg` is `-rw-r-----` (`640`) and `sub` is `drwxr-x---` (`750`).
- `ls -ld shared` shows `drwxrws---` (`2770`).
- `getfacl` shows `mask::r--` and `ls -l` displays a trailing `+` sign (`-rw-r-----+`).

## 6. Common Errors & Diagnosis
- **`setfacl: command not found`:** Install `acl` package (`sudo apt install acl` / `sudo dnf install acl`).
- **Running `chmod g-r` after setting ACLs:** In POSIX ACLs, `chmod` on group bits updates the **ACL `mask`**, unexpectedly clamping named ACL users too! Re-verify with `getfacl`.

## 7. Safety Warnings & Cleanup
> **Warning:** **Never** run `chmod -R` or `chown -R` on system roots (`/`, `/etc`, `/var`) or grant `777`. Keep changes scoped strictly inside `~/lab03-perms`.
```bash
$ setfacl -b ~/lab03-perms/shared/secret.env
$ cd ~ && rm -rf ~/lab03-perms
```

## 8. Further Challenges & Interview Relevance
- Challenge: Verify how removing `+x` from parent dir `shared` blocks reading `shared/secret.env` even if the file itself has `644` (`namei -l`).
- Interview link: Tests kernel owner-first evaluation order, SSH `600` key checks, and container bind-mount permissions.
