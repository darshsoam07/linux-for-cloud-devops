# Module 03: Linux Filesystem and FHS

**Difficulty:** Beginner | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [Filesystem Tree & Path Lab](../interactive/index.html#filesystem) | **Linked Lab:** [Lab 02 — Filesystem Exploration](../labs/02-Filesystem/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Navigate the Linux Filesystem Hierarchy Standard (FHS) and locate configs, logs, binaries, and virtual kernel trees.
2. Distinguish absolute paths from relative paths and resolve symbolic links safely.
3. Explain directory entries (`dentry`), **inodes**, and data blocks, and compare hard links vs symbolic links.
4. Inspect block devices, mounted filesystems, disk capacity (`df -hT`), inode usage (`df -i`), and directory size (`du`).
5. Edit server files cleanly using Nano and Vim, and outline safe AWS EBS disk/filesystem expansion steps.

## Prerequisites

- [Module 01: Linux Fundamentals](../01-Linux-Fundamentals/README.md).

---

## 1. Introduction & Mental Model

Unlike drive-letter OS designs (`C:\`, `D:\`), Linux assembles **one unified tree** rooted at `/`. Separate disks, NVMe partitions, network shares, and in-memory kernel interfaces are attached ("mounted") onto directories inside that single tree.

Inside a filesystem (`ext4`, `xfs`), a **filename is not the file**. A directory simply maps a filename to an **inode number**. The **inode** stores metadata (permissions, owner UID/GID, size, timestamps, link count, and pointers to disk blocks), while the data blocks hold the file bytes.

---

## 2. Core Concepts

### Key FHS Directories

| Path | Role | Cloud / Ops Examples |
|---|---|---|
| `/` | Root of the entire filesystem tree | Must remain mountable and uncrowded |
| `/etc` | Host-wide static configuration | `/etc/ssh/sshd_config`, `/etc/fstab`, `/etc/nginx/` |
| `/var` | Variable runtime data & logs | `/var/log/`, `/var/lib/docker/`, `/var/cache/` |
| `/home`, `/root` | User home directories vs root's home | `/home/ubuntu/.ssh/authorized_keys` |
| `/usr`, `/bin`, `/sbin` | User-space programs, libraries (`/bin`/`/sbin` often symlinked into `/usr` on modern distros) | `/usr/bin/python3`, `/usr/sbin/sshd` |
| `/boot` | Kernel images, `initramfs`, GRUB (`/boot/efi` for UEFI ESP) | Keep old unused kernels pruned if `/boot` is small |
| `/tmp`, `/var/tmp` | Temporary files (usually sticky-bit `1777`) | `/tmp` may be `tmpfs` (RAM-backed) or cleared on boot |
| `/dev`, `/proc`, `/sys` | Virtual/device trees exposed by kernel | `/dev/nvme0n1`, `/proc/meminfo`, `/sys/fs/cgroup` |
| `/mnt`, `/media`, `/opt` | Temporary/custom mounts & optional vendor software | `/opt/aws/`, `/mnt/data` |

### Hard Links vs Symbolic Links

- **Hard Link (`ln target linkname`):** Adds another directory entry pointing to the **exact same inode number**. Data remains intact until the link count reaches `0` *and* no running process holds an open file descriptor to it. Cannot cross filesystem mount boundaries and generally disallowed on directories.
- **Symbolic Link (`ln -s target linkname`):** Creates a separate file with its **own inode** storing a path string. Can cross filesystems and link directories, but becomes **dangling (broken)** if the target is moved or deleted.

---

## 3. Internal Working / Execution Model

1. **Path Resolution (`namei`):** Starting from `/` (absolute) or `$PWD` (relative), the VFS reads directory entries one component at a time (`/` → `var` → `log` → `syslog`). Each directory requires execute (`x`) permission to traverse.
2. **Deleting a File (`unlink`):** `rm file.txt` removes the directory entry and decrements the inode's link count (`nlink`). If `nlink` drops to `0` *and* no process has the file open, the kernel frees the inode and data blocks.
3. **Virtual Filesystems (`/proc`, `/sys`, `/dev`):** Files like `/proc/cpuinfo` or `/proc/meminfo` occupy zero disk sectors; reading them triggers kernel handlers that format live kernel memory structures on the fly.

---

## 4. Visual Explanation

![Linux Filesystem Hierarchy, Virtual Trees, and Inode Link Model](../assets/diagrams/03-visual.svg)

*Figure: FHS directory tree, mount points, virtual kernel trees (`/proc`, `/sys`, `/dev`), and inode-to-data-block pointers for hard vs symbolic links.*

![Illustrative Terminal Breakdown of ls -li](../assets/terminal/ls-la-inode-anatomy.svg)

*Figure: Annotated illustrative breakdown of `ls -li` columns showing inode numbers, file types, permissions, hard-link counts, and symlink targets.*

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax / Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `pwd`, `cd`, `ls` | Navigate & inspect directories | `ls -lah` (human, hidden), `ls -li` (inodes) | Normal user | Trailing slash on symlink (`ls -l sym/`) inspects target dir |
| `stat`, `file` | Inspect inode metadata & file type | `stat file`, `file binary` | Normal user | Distinguishes actual content (ELF, ASCII) from extension |
| `ln` | Create hard or symbolic links | `ln a b` (hard), `ln -s /abs/target link` (sym) | User (dir write) | Prefer absolute targets for symlinks moved across dirs |
| `df` | Show mounted filesystem capacity | `df -hT` (size + type), `df -i` (inodes!) | Normal user | `df -h` can show free GB while `df -i` is 100% full! |
| `du` | Estimate file/directory space usage | `du -xhd1 /var` (stay on 1 filesystem, depth 1) | User / `sudo` | Always pass `-x` when scanning `/` so `/proc` or mounts aren't double-counted |
| `lsblk`, `blkid`, `findmnt` | Inspect disks, UUIDs & mounts | `lsblk -f`, `findmnt --verify` | Read: user; `blkid` UUID refresh may need `sudo` | **Risk:** Never run `mkfs`, `fdisk`, or `parted` outside a verified scratch disk/VM |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** demonstrating typical Linux coreutils/util-linux behavior. Exact inode numbers, device names (`/dev/nvme0n1` vs `/dev/sda`), and UUIDs vary by system.

```bash
# 1. Compare hard link vs symbolic link inodes (Normal user in scratch dir)
$ mkdir -p /tmp/fs-demo && cd /tmp/fs-demo
$ printf 'hello\n' > orig.txt
$ ln orig.txt hard.txt
$ ln -s orig.txt sym.txt
$ ls -li
# Illustrative example output:
# 524301 -rw-r--r-- 2 alice alice 6 Nov 26 14:10 hard.txt
# 524301 -rw-r--r-- 2 alice alice 6 Nov 26 14:10 orig.txt
# 524309 lrwxrwxrwx 1 alice alice 8 Nov 26 14:11 sym.txt -> orig.txt

# 2. Check block space AND inode usage (Normal user)
$ df -hT /
# Illustrative example output:
# Filesystem     Type  Size  Used Avail Use% Mounted on
# /dev/nvme0n1p1 ext4   30G   12G   17G  42% /

$ df -i /
# Illustrative example output:
# Filesystem     Inodes  IUsed  IFree IUse% Mounted on
# /dev/nvme0n1p1 1966080 142310 1823770  8% /
```

**Interpretation:**
- Both `orig.txt` and `hard.txt` share **inode `524301`** and link count **`2`**. Removing `orig.txt` leaves `hard.txt` completely readable (`nlink` becomes `1`), whereas `sym.txt` (different inode `524309`) breaks (`No such file or directory`).
- Always run both `df -hT` and `df -i`: millions of tiny session or cache files can exhaust 100% of inodes while gigabytes of space remain free.

---

## 7. Essential Server Text Editors (Nano & Vim)

Server troubleshooting often requires editing config files directly over SSH without a GUI:

- **Nano:** Beginner-friendly terminal editor (`nano /path/file`). Key shortcuts shown at bottom: `Ctrl+O` (save), `Ctrl+X` (exit), `Ctrl+W` (search).
- **Vim:** Modal editor installed almost everywhere (`vim /path/file`). Starts in **Normal mode** (navigation); press `i` for **Insert mode**; press `Esc` to return to Normal mode; type `:wq` (save & quit) or `:q!` (quit without saving); type `/pattern` to search.

---

## 8. Distribution Differences & Cloud/DevOps Relevance

- **Default Filesystems:** Ubuntu LTS typically defaults to `ext4`; RHEL 8/9 and Amazon Linux 2023 commonly use `xfs`. Note that **XFS cannot be shrunk** — only grown — whereas `ext4` supports offline shrinking (`resize2fs`).
- **AWS EBS Online Expansion (EC2):** Increasing an EBS volume size in AWS expands only the underlying block device (`/dev/nvme0n1`). Inside Linux you must:
  1. Confirm new disk size vs old partition size with `lsblk`.
  2. Grow the partition: `sudo growpart /dev/nvme0n1 1` *(space before partition number!)*.
  3. Grow the filesystem online: `sudo resize2fs /dev/nvme0n1p1` (ext4) or `sudo xfs_growfs -d /` (XFS, targeting the **mount point**).
- **`/etc/fstab` Safety:** Always reference cloud volumes by **UUID** (`blkid`) rather than `/dev/nvme*` or `/dev/sd*` because device enumeration order can change across reboots. Include `nofail` for non-root data mounts.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** An application fails with `No space left on device`, yet `df -h` shows `/` at only `55%` used.

1. **Evidence Check:** Run `df -i` to inspect inode usage across mount points.
2. **Root Cause:** Millions of small temporary files (e.g., uncleaned session files or mail queue files) consumed 100% of allocated inodes on the `ext4` filesystem.
3. **Safe Remediation:** Locate the high-count directory safely (e.g., `sudo find /var -xdev -printf '%h\n' | sort | uniq -c | sort -rn | head`), archive/clean only verified junk files in small batches, and automate retention/cron cleanup.

---

## 10. Hands-on Exercises

Complete [Lab 02 — Filesystem Exploration](../labs/02-Filesystem/README.md):
1. Explore `/etc`, `/var/log`, `/proc/cpuinfo`, `/proc/meminfo`, `/sys/block`, and `/dev/null`.
2. Create a temporary directory, test hard vs symbolic links, remove the original file, and compare `stat` output before and after.
3. Practice saving and exiting a test file in both `nano` and `vim` (`Esc`, `:wq`, `:q!`).

---

## 11. Interview Questions (With Answers)

1. **What is an inode, and what information does it NOT store?**
   - *Answer:* An inode stores file metadata (mode/permissions, UID, GID, file size, timestamps, hard-link count, and data-block pointers). It does **not** store the filename or directory path — filenames live in directory entries (`dentry`).
   - *Follow-up:* Why can't a standard hard link span two separate filesystems? *(Inode numbers are only unique per filesystem.)*

2. **Why do `df -h` and `du -sh` sometimes report completely different space usage?**
   - *Answer:* If a running process holds an open file descriptor to a file that was deleted via `rm`, directory entries disappear (`du` no longer sees it), while the kernel cannot reclaim the blocks until the process closes the FD (`df` still counts it as used). Find such files with `sudo lsof +L1`.

3. **What happens when you expand an AWS EBS volume without running Linux commands?**
   - *Answer:* The block device grows, but neither the partition table nor the filesystem (`ext4`/`xfs`) grows automatically unless `cloud-init` triggers on reboot or you run `growpart` + `resize2fs`/`xfs_growfs`.

---

## 12. Knowledge Check

1. **Which virtual directory provides live per-process and kernel memory status without consuming disk space?**
   - A) `/var`  B) `/proc`  C) `/etc`  D) `/boot`
   - **Answer: B.** `/proc` (`procfs`) is a virtual kernel interface in RAM.

2. **If `orig.txt` has a hard link `hard.txt` and a symbolic link `sym.txt`, what breaks when you run `rm orig.txt`?**
   - A) Both break  B) `hard.txt` breaks only  C) `sym.txt` becomes dangling; `hard.txt` still works  D) Neither breaks
   - **Answer: C.** `hard.txt` points directly to the inode (`nlink` drops from 2 to 1), whereas `sym.txt` points to the missing filename string.

---

## 13. Quick Revision

- **Single root `/`** mounts disks and virtual trees (`/proc`, `/sys`, `/dev`).
- **Dentry** maps name → **Inode** (metadata + blocks).
- Check **both** `df -hT` (capacity) and `df -i` (inodes); use `du -xhd1` to avoid crossing mounts.
- Cloud `/etc/fstab`: mount by `UUID=` + add `nofail` on data volumes + test with `sudo mount -a`.

---

## 14. Official Technical References

- Filesystem Hierarchy Standard & Linux `hier(7)` / `inode(7)` / `df(1)`: https://man7.org/linux/man-pages/
- Linux Kernel Procfs & Filesystems Docs: https://docs.kernel.org/
- AWS EC2 Extend Linux Filesystem (`growpart`, `resize2fs`, `xfs_growfs`): https://docs.aws.amazon.com/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 02: Architecture & Boot](../02-Linux-Architecture-and-Boot-Process/README.md) | [Module Map](../MODULE-MAP.md) | [Filesystem Tree & Path Lab](../interactive/index.html#filesystem) | [Lab 02](../labs/02-Filesystem/README.md) | [Module 04: Commands & Text Processing →](../04-Linux-Commands-and-Text-Processing/README.md) |
