# Lab 02: Filesystem Exploration, Inodes & Links

**Difficulty:** Beginner | **Estimated Effort:** ~30–40 minutes *(estimate)* | **Related Module:** [Module 03 — Linux Filesystem & FHS](../../03-Linux-Filesystem-and-FHS/README.md)

---

## 1. Objective & Learning Outcomes
Explore FHS disk vs virtual directories (`/proc`, `/sys`, `/dev`), compare inode behavior between hard links and symbolic links, and measure filesystem blocks (`df -hT`) vs inodes (`df -i`).

## 2. Prerequisites & Environment Assumptions
- [Lab 01](../01-Linux-Command-Basics/README.md) completed; running in a disposable Linux environment.

## 3. Concepts Covered
FHS layout, `procfs`/`sysfs`, `stat`, `ls -li`, hard links vs symbolic links, dangling links, `df -hT`, `df -i`, `du -xhd1`, Nano/Vim.

## 4. Step-by-Step Instructions
```bash
# 1. Inspect virtual vs persistent filesystem mounts
$ df -hT
$ df -i
$ head -n 5 /proc/meminfo /proc/cpuinfo

# 2. Build a safe link test area
$ mkdir -p ~/lab02-fs && cd ~/lab02-fs
$ printf 'v1-data\n' > orig.txt
$ ln orig.txt hard.txt
$ ln -s orig.txt sym.txt
$ ls -li
$ stat orig.txt

# 3. Remove original entry and observe hard vs symbolic link behavior
$ rm orig.txt
$ ls -li
$ cat hard.txt
$ cat sym.txt || true   # Expect "No such file or directory" (dangling link!)
$ readlink sym.txt
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- Before `rm orig.txt`, `orig.txt` and `hard.txt` show identical inode numbers and `Links: 2`.
- After `rm orig.txt`, `cat hard.txt` still outputs `v1-data` (`Links: 1`), while `cat sym.txt` fails because `sym.txt` points to the removed path name.

## 6. Common Errors & Diagnosis
- **Relative symlink breaks after `mv`:** Creating `ln -s ../file link` and moving `link` breaks the relative target. Prefer absolute targets when symlinks move across directories.

## 7. Safety Warnings & Cleanup
> **Warning:** Do **not** edit `/etc/fstab` or run `mkfs` / `fdisk` / `parted` during this lab.
```bash
$ cd ~ && rm -rf ~/lab02-fs
```

## 8. Further Challenges & Interview Relevance
- Practice creating and exiting a file cleanly in both `nano` (`Ctrl+O`, `Ctrl+X`) and `vim` (`i`, `Esc`, `:wq`).
- Interview link: Directly supports inode vs filename questions and `df -h` vs `df -i` capacity checks.
