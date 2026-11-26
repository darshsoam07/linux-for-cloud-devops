# Module 02: Linux Architecture and Boot Process

**Difficulty:** Beginner | **Estimated Study Time:** ~60–90 minutes *(estimate)* | **Interactive:** [Kernel/User Space & Boot Explorer](../interactive/index.html#boot) | **Linked Lab:** [Lab 01 — Linux Command Basics](../labs/01-Linux-Command-Basics/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Explain how user-space libraries invoke system calls to request kernel services.
2. Trace the full Linux boot sequence from BIOS/UEFI firmware through GRUB2, the kernel, `initramfs`, and `systemd` PID 1.
3. Distinguish BIOS/MBR from UEFI/GPT and explain the role of the EFI System Partition (ESP).
4. Explain why `initramfs` is required before mounting the real root filesystem.
5. Inspect boot logs (`journalctl -b`), `systemd` targets, and Cloud `cloud-init` startup stages safely.

## Prerequisites

- [Module 01: Linux Fundamentals](../01-Linux-Fundamentals/README.md).

---

## 1. Introduction & Mental Model

When a Linux machine or Cloud VM starts, the CPU begins executing firmware — not Linux. That firmware does not understand `ext4`, XFS, LVM, encrypted disks, or SSH. Booting is therefore a **handoff relay**, where each stage initializes just enough capability to load the next, larger stage until `systemd` (PID 1) launches your services and login prompt.

---

## 2. Core Concepts

- **System Calls (`syscalls`):** Controlled entry points (`openat`, `read`, `write`, `close`, `clone`, `execve`, `exit_group`) into kernel space. Applications call C library wrappers (`glibc`/`musl`), which execute a CPU trap instruction to enter kernel mode.
- **BIOS vs UEFI:**
  - **BIOS (Legacy):** Reads a 512-byte Master Boot Record (MBR) on sector 0; traditionally paired with MBR partitioning (2 TiB disk / 4 primary partition limits).
  - **UEFI (Modern):** Firmware understands FAT filesystems directly, reads GUID Partition Tables (GPT), and loads signed `.efi` bootloaders from an EFI System Partition (typically mounted at `/boot/efi`).
- **Bootloader (GRUB2):** Presents kernel selection menus, passes kernel boot parameters (`root=UUID=... ro quiet`), and loads both the compressed kernel (`vmlinuz`) and initial RAM filesystem (`initramfs` / `initrd`) into RAM.
- **`initramfs`:** Temporary compressed root filesystem unpacked into memory so the kernel can load storage/NVMe/LVM/RAID/LUKS drivers needed to locate and mount the real `/` disk.
- **PID 1 (`systemd`):** First user-space process (`PID 1`). Reads `/etc/fstab`, mounts real filesystems, activates dependencies, and converges on a target (`multi-user.target` for servers, `graphical.target` for desktops).

---

## 3. Internal Working / Execution Model

1. **Firmware Initialization:** POST checks hardware; BIOS executes MBR boot code or UEFI loads `\EFI\<distro>\grubx64.efi` (or `shimx64.efi` with Secure Boot).
2. **GRUB2 Execution:** Reads `/boot/grub/grub.cfg` (or `/boot/grub2/grub.cfg` on RHEL), loads `vmlinuz` + `initramfs` into RAM, and jumps to kernel entry.
3. **Kernel + `initramfs`:** Kernel initializes memory, CPU, interrupts, and unpacks `initramfs` into rootfs. Early scripts/systemd-in-initramfs load storage drivers, unlock encrypted/LVM volumes, mount the real root device read-only, and execute `switch_root` to `/sbin/init` (`/lib/systemd/systemd`).
4. **User-Space Initialization (`systemd`):** `systemd` mounts `/etc/fstab` filesystems, brings up `sysinit.target`, networking, `cloud-init` (on cloud images), and reaches `multi-user.target`.

---

## 4. Visual Explanation

![Linux boot process from firmware through GRUB2, kernel, initramfs, and systemd](../assets/diagrams/02-visual.svg)

*Figure: End-to-end Linux boot pipeline contrasting BIOS/MBR with UEFI/GPT and showing common failure clues per stage.*

```mermaid
sequenceDiagram
    participant FW as BIOS / UEFI Firmware
    participant GRUB as GRUB2 Bootloader
    participant K as Linux Kernel + initramfs
    participant PID1 as systemd (PID 1)
    FW->>GRUB: Load boot binary (MBR or /boot/efi)
    GRUB->>K: Load vmlinuz + initramfs + cmdline
    K->>K: Probe NVMe/LVM/LUKS & mount real /
    K->>PID1: switch_root & exec /sbin/init (PID 1)
    PID1->>PID1: Mount /etc/fstab, run cloud-init, start sshd
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax / Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `ps -p 1 -o pid,comm,args` | Identify PID 1 init process | Exact flags `-p 1 -o ...` | Normal user | Read-only; confirms `systemd` vs container entrypoint |
| `systemctl get-default` | Show default boot target | `systemctl get-default` | Normal user | **Warning:** Do not run `systemctl set-default emergency.target` on remote servers |
| `systemctl list-units --type=target` | List active boot targets | Add `--all` to see inactive targets | Normal user | Read-only inspection |
| `journalctl -b` | Inspect current boot logs | `-b -1` (previous boot), `-p err` (errors) | User (`adm`/`systemd-journal`) or `sudo` | Requires persistent `/var/log/journal` for `-b -1` across reboots |
| `systemd-analyze` | Measure kernel vs user-space boot time | `systemd-analyze blame`, `critical-chain` | Normal user | Read-only timing breakdown; helps isolate slow mounts or `cloud-init` delays |
| `dmesg` | Read kernel ring buffer messages | `dmesg -T \| less` (human timestamps) | Often requires `sudo` on hardened kernels | Displays early driver, disk, and OOM kernel events |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** representing a standard `systemd`-based Linux VM. Container shells and non-`systemd` minimal environments will show different PID 1 processes.

```bash
# 1. Confirm PID 1 init system (Normal user)
$ ps -p 1 -o pid,ppid,comm,args
# Illustrative example output:
#     PID    PPID COMMAND         ARGS
#       1       0 systemd         /sbin/init

# 2. Check boot target and boot timing (Normal user)
$ systemctl get-default
# Illustrative example output:
# multi-user.target

$ systemd-analyze
# Illustrative example output:
# Startup finished in 2.410s (kernel) + 8.932s (userspace) = 11.342s
# multi-user.target reached after 8.910s in userspace.

# 3. Inspect errors from current boot (Administrative if unprivileged user lacks journal access)
$ sudo journalctl -b -p err --no-pager
# Illustrative example output:
# Nov 26 10:02:14 vm-01 kernel: ...
```

**Interpretation:**
- `systemd` always runs as `PID 1` with `PPID 0` on full systemd Linux hosts. Inside a Docker container, `PID 1` is typically your application or entrypoint instead.
- If `systemd-analyze` shows long `kernel` time, investigate hardware/driver probing; if `userspace` dominates, run `systemd-analyze blame` to spot hanging NFS/`fstab` mounts or slow `cloud-init` metadata fetches.

---

## 7. Distribution Differences

| Aspect | Ubuntu / Debian | RHEL / Rocky / AlmaLinux |
|---|---|---|
| **GRUB Config Path** | `/boot/grub/grub.cfg` (updated via `sudo update-grub`) | `/boot/grub2/grub.cfg` (updated via `sudo grub2-mkconfig -o ...`) |
| **initramfs Builder** | `initramfs-tools` (`update-initramfs -u`) | `dracut` (`dracut --regenerate-all --force`) |
| **Boot Kernel Cmdline File** | `/etc/default/grub` | `/etc/default/grub` (and BLS entries in `/boot/loader/entries/` on RHEL 8/9) |

> **Warning:** Regenerating GRUB or `initramfs` (`update-grub`, `dracut`) modifies boot metadata. Never run these blindly without verifying `/boot` free space (`df -h /boot`) and preserving a working fallback kernel entry.

---

## 8. Cloud, DevOps & SRE Relevance

- **AWS EC2 Serial Console & Nitro Boot:** When an EC2 Linux instance fails SSH health checks (`1/2` or `2/2` status checks), cloud engineers cannot run `ssh`. Use the **EC2 Serial Console** or **Get Console Output** to inspect whether the VM stalled at GRUB, `initramfs` (`dracut`), or `systemd` `emergency.target`.
- **`cloud-init` Boot Stage:** Cloud AMIs run `cloud-init` during boot to fetch instance metadata, install SSH public keys into `~/.ssh/authorized_keys`, resize root partitions, and run `user-data` scripts. Logs live in `/var/log/cloud-init.log` and `/var/log/cloud-init-output.log`.
- **Kernel Upgrades & `initramfs`:** If `/boot` fills to 100%, a package upgrade can leave a truncated `initramfs`, making the next reboot panic. Always check `df -h /boot` after kernel patching.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** After adding a secondary data disk to `/etc/fstab` and rebooting a cloud VM, SSH never comes up. Console logs show `You are in emergency mode`.

1. **Cause:** An invalid device UUID or unreachable mount in `/etc/fstab` halted `local-fs.target` before `sshd.service` started.
2. **Recovery:** Access serial/rescue console (or attach the root volume to a rescue VM in cloud environments), inspect `/etc/fstab` against `blkid`, and add the `nofail` mount option for non-root data disks (`UUID=... /data xfs defaults,nofail 0 2`).
3. **Prevention:** Always run `sudo findmnt --verify` and `sudo mount -a` after editing `/etc/fstab` before rebooting.

---

## 10. Hands-on Exercises

1. On a safe Linux VM (see [Lab 01](../labs/01-Linux-Command-Basics/README.md)), inspect `ps -p 1 -o pid,comm,args` and `cat /proc/cmdline`.
2. Inspect `ls -lh /boot` to identify the kernel (`vmlinuz-*`) and `initramfs`/`initrd.img-*` images.
3. Run `systemctl list-units --type=target` and `systemd-analyze critical-chain` (read-only).

---

## 11. Interview Questions (With Answers)

1. **What is `initramfs` and why is it necessary?**
   - *Answer:* `initramfs` is a compressed temporary root filesystem loaded into RAM by GRUB2 alongside the kernel. It holds the kernel modules and early userspace tools (NVMe, LVM, RAID, LUKS) required to discover and mount the real root filesystem before `switch_root` starts `/sbin/init`.
   - *Follow-up:* What happens if `initramfs` is missing the driver for the root block device? *(Kernel panic or drop into initramfs/dracut emergency shell because `/` cannot be mounted.)*

2. **How do BIOS and UEFI differ during Linux startup?**
   - *Answer:* BIOS relies on MBR sector 0 boot code and legacy 16-bit initialization with 2 TiB MBR limits; UEFI executes directly from a FAT32 EFI System Partition on a GPT disk, supports >2 TiB disks, and supports Secure Boot verification.

3. **How do you see logs from the *previous* failed boot once a system restarts?**
   - *Answer:* `sudo journalctl -b -1` (requires persistent journald storage under `/var/log/journal/` or `Storage=persistent` in `/etc/systemd/journald.conf`).

---

## 12. Knowledge Check

1. **Which process runs as PID 1 on a standard Ubuntu Server or Rocky Linux host?**
   - A) `grub`  B) `bash`  C) `systemd`  D) `kernel`
   - **Answer: C.** The kernel runs in kernel space without a user-space PID; `systemd` (`/sbin/init`) is started as PID 1.

2. **A VM hangs in `emergency.target` immediately after an `/etc/fstab` edit. Which mount option prevents non-critical secondary disks from blocking boot?**
   - A) `ro`  B) `nofail`  C) `noexec`  D) `sync`
   - **Answer: B.** `nofail` instructs `systemd` not to fail boot if the device is absent at startup.

---

## 13. Quick Revision

- **Boot relay:** Firmware (BIOS/UEFI) → Bootloader (GRUB2) → Kernel + `initramfs` → `switch_root` → `systemd` (PID 1) → `cloud-init` / targets → login.
- **System calls** bridge user-space `glibc` wrappers into kernel space.
- **Verify `/etc/fstab` changes live** with `mount -a` and `findmnt --verify` before ever rebooting.

---

## 14. Official Technical References

- systemd Manuals (`systemd(1)`, `systemd.special(7)`, `journalctl(1)`): https://www.freedesktop.org/software/systemd/man/latest/
- Linux Kernel Documentation: https://docs.kernel.org/
- Red Hat Boot Process & GRUB2 Docs: https://docs.redhat.com/
- Ubuntu Server Documentation: https://ubuntu.com/server/docs

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 01: Linux Fundamentals](../01-Linux-Fundamentals/README.md) | [Module Map](../MODULE-MAP.md) | [Boot Explorer](../interactive/index.html#boot) | [Lab 01](../labs/01-Linux-Command-Basics/README.md) | [Module 03: Filesystem & FHS →](../03-Linux-Filesystem-and-FHS/README.md) |
