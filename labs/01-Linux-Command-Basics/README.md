# Lab 01: Linux Command Basics & Text Processing

**Difficulty:** Beginner | **Estimated Effort:** ~30–40 minutes *(estimate)* | **Related Modules:** [Module 01](../../01-Linux-Fundamentals/README.md), [Module 02](../../02-Linux-Architecture-and-Boot-Process/README.md), [Module 04](../../04-Linux-Commands-and-Text-Processing/README.md), [Module 05](../../05-Linux-Basics-Rapid-Revision/README.md)

---

## 1. Objective & Learning Outcomes
Collect a read-only host inventory, distinguish exported vs local shell variables, and compose Unix text pipelines (`grep`, `awk`, `sort`, `uniq -c`, `find`) with clean `stdout`/`stderr` redirection.

## 2. Prerequisites & Environment Assumptions
- Completed [Lab 00](../00-Environment-Setup/README.md); running inside any Linux VM, WSL2 Ubuntu, or container.

## 3. Concepts Covered
Host identity (`uname`, `/etc/os-release`), `$PATH`, `export`, file descriptors `0/1/2`, `find`, `grep`, `awk`, `sed`, `sort | uniq -c`.

## 4. Step-by-Step Instructions
```bash
# 1. Create an isolated workspace
$ mkdir -p ~/lab01-basics && cd ~/lab01-basics

# 2. Capture host inventory (read-only)
$ {
  uname -a
  cat /etc/os-release
  id
  printenv PATH
} > inventory.txt
$ cat inventory.txt

# 3. Test local vs exported environment variables
$ SECRET_LOCAL="hidden"
$ export SHARED_ENV="visible"
$ bash -c 'printf "local=[%s] exported=[%s]\n" "${SECRET_LOCAL:-}" "${SHARED_ENV:-}"'

# 4. Generate a sample web log & triage with awk/sort/uniq
$ cat <<'EOF' > sample-access.log
203.0.113.10 GET /api/orders 200
198.51.100.5 GET /api/orders 502
203.0.113.10 POST /api/pay 500
198.51.100.5 GET /api/orders 502
192.0.2.44 GET /health 200
EOF
$ awk '$4 >= 500 {print $1}' sample-access.log | sort | uniq -c | sort -rn

# 5. Separate stdout and stderr when running find
$ find /etc -maxdepth 2 -name '*.conf' > found.txt 2> find-err.log
$ wc -l found.txt find-err.log
```

## 5. Expected Results & Verification
> **Illustrative example output:**
```text
local=[] exported=[visible]
      2 198.51.100.5
      1 203.0.113.10
```
Verify `found.txt` contains `.conf` paths while `find-err.log` isolated permission warnings without cluttering `found.txt`.

## 6. Common Errors & Diagnosis
- **Redirecting into the same file (`grep 500 sample-access.log > sample-access.log`):** Wipes the file before reading. Always write to a distinct output file.
- **Skipping `sort` before `uniq -c`:** Causes duplicate IPs that are non-adjacent to be counted separately.

## 7. Safety Warnings & Cleanup
> **Warning:** Double-check `pwd` before deleting scratch directories with `rm -rf`.
```bash
$ cd ~ && rm -rf ~/lab01-basics
```

## 8. Further Challenges & Interview Relevance
- Challenge: Use `sed 's/502/503/g' sample-access.log | diff -u sample-access.log -` to preview changes safely without `-i`.
- Interview link: Explains FD `0/1/2`, `> file 2>&1` ordering, and why `awk` beats `cut` on whitespace logs.
