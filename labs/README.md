# Hands-On Linux Labs

Practical, step-by-step labs designed to progress from initial environment setup to production SRE troubleshooting. Every lab must be run inside a **disposable local environment** (WSL2 Ubuntu, Ubuntu Server VM, VirtualBox, or ephemeral Docker containers) — never on a production host.

See [`LABS-INDEX.md`](../LABS-INDEX.md) for the complete 15-lab curriculum matrix (`00` through `14`).

## Lab Safety Contract

1. **Isolate destructive practice:** Commands such as `rm -rf`, `mkfs`, `dd`, `fdisk`, `parted`, `iptables`, `chmod -R`, `chown -R`, and `systemctl disable` can destroy data or sever SSH access if misapplied. Run them only inside dedicated scratch directories or disposable VMs/containers.
2. **Observe before mutating:** Always check `pwd`, `ls`, `df`, and `id` before creating or deleting files or users.
3. **Always run Cleanup:** Remove temporary files, scratch users, cron entries, and test containers when finished.

## Lab Report Template

Record your observations during each lab:
- **Objective:**
- **Environment / Distro / Kernel:**
- **Preconditions:**
- **Commands Executed:**
- **Expected vs Observed Output:**
- **Troubleshooting Notes:**
- **Cleanup Verified:**
