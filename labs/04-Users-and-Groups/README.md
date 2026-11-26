# Lab 04: Users, Groups & Least-Privilege Sudo

**Difficulty:** Intermediate | **Estimated Effort:** ~40 minutes *(estimate)* | **Related Module:** [Module 07 — Linux Users & Groups](../../07-Linux-Users-and-Groups/README.md)

---

## 1. Objective & Learning Outcomes
Provision temporary Linux users and groups safely, append supplementary groups with `usermod -aG`, verify NSS identity with `getent` and `id`, and test a narrowly scoped `visudo` rule.

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM or container with `sudo` access (do **not** test account creation/deletion on shared hosts).

## 3. Concepts Covered
`/etc/passwd`, `/etc/shadow`, `/etc/group`, `getent`, `useradd`, `usermod -aG`, `nologin` service users, `visudo`, `sudo -l`.

## 4. Step-by-Step Instructions
```bash
# 1. Create a temporary group and user cleanly
$ sudo groupadd labops
$ sudo useradd -m -s /bin/bash labuser
$ sudo usermod -aG labops labuser
$ id labuser
$ getent group labops

# 2. Create a non-login service account
$ sudo useradd --system --shell /usr/sbin/nologin --no-create-home labsvc
$ getent passwd labsvc

# 3. Create a narrowly scoped sudoers drop-in via visudo (checks syntax automatically)
$ echo 'labuser ALL=(root) NOPASSWD: /usr/bin/id' | sudo tee /etc/sudoers.d/lab-readonly >/dev/null
$ sudo chmod 440 /etc/sudoers.d/lab-readonly
$ sudo visudo -cf /etc/sudoers.d/lab-readonly
$ sudo -l -U labuser
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- `id labuser` lists both primary group `labuser` and supplementary group `labops`.
- `visudo -cf /etc/sudoers.d/lab-readonly` prints `parsed OK`.
- `sudo -l -U labuser` confirms `labuser` may run only `/usr/bin/id` as `root`.

## 6. Common Errors & Diagnosis
- **Running `usermod -G` without `-a`:** Overwrites existing supplementary groups (e.g., strips `sudo`/`wheel`). Always pass `-aG`.
- **Wrong mode on `/etc/sudoers.d/*`:** Must be `0440` (`chmod 440`); otherwise `sudo` ignores the file.

## 7. Safety Warnings & Cleanup
> **Warning:** Confirm exact temporary usernames (`labuser`, `labsvc`) before running `userdel`. Never delete real admin users.
```bash
$ sudo rm -f /etc/sudoers.d/lab-readonly
$ sudo userdel -r labuser
$ sudo userdel labsvc
$ sudo groupdel labops
```

## 8. Further Challenges & Interview Relevance
- Challenge: Test what happens when trying `su - labsvc` on a `/usr/sbin/nologin` account.
- Interview link: Covers `/etc/shadow` separation, `getent` vs `/etc/passwd`, and `visudo` syntax protection.
