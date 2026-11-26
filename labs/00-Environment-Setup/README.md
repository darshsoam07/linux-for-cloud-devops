# Lab 00: Environment Setup

**Difficulty:** Beginner | **Estimated Effort:** ~20–30 minutes *(estimate)* | **Related Modules:** [Module 01](../../01-Linux-Fundamentals/README.md), [Module 15](../../15-Linux-and-Docker-Containers/README.md)

---

## 1. Objective & Learning Outcomes
Provision a safe, disposable Linux practice environment without requiring a paid cloud account, verify command-line tooling, and establish snapshot/container reset habits.

## 2. Prerequisites & Environment Assumptions
- Windows 10/11 (WSL2 or VirtualBox/Docker Desktop), macOS (Multipass/UTM/Docker Desktop), or Linux (KVM/VM/Docker).
- No paid AWS or cloud account required.

## 3. Concepts Covered
Virtual machine vs WSL2 vs disposable Docker container; kernel vs userland verification; safe sandbox isolation.

## 4. Step-by-Step Instructions & Commands

### Option A — Disposable Ubuntu Container (Fastest for CLI, Permissions, Bash & Text Labs)
Note: Standard containers do **not** run `systemd` as PID 1; use Option B or C for `systemd` (Lab 08) and firewall/boot exercises.

```bash
# Run an interactive disposable Ubuntu 24.04 container
$ docker run --rm -it --name linux-lab ubuntu:24.04 bash
# Inside container, update package list and install core diagnostic tools:
apt-get update && apt-get install -y iproute2 dnsutils procps curl acl vim nano cron
```

### Option B — Windows WSL2 Ubuntu (Great for Everyday CLI, Scripting & Monitoring)
```powershell
# Run in Windows PowerShell (Administrator if enabling WSL for the first time):
wsl --install -d Ubuntu
```
*(Enable `systemd=true` in `/etc/wsl.conf` if practicing Lab 08 inside WSL2.)*

### Option C — Full Local Linux VM (VirtualBox / Multipass / UTM / KVM — Best for All 15 Labs)
```bash
# Example using Canonical Multipass (if installed):
multipass launch 24.04 --name linux-devops-lab --cpus 2 --memory 2G --disk 15G
multipass shell linux-devops-lab
```

## 5. Expected Results & Verification
> **Illustrative example output:**
```bash
$ uname -a && cat /etc/os-release | head -n 3
# Linux linux-devops-lab 6.8.0-generic x86_64 GNU/Linux
# PRETTY_NAME="Ubuntu 24.04 LTS"
```
Confirm you have a working shell, `id`, `ip`, `ps`, `python3`, and a dedicated scratch directory (`mkdir -p ~/linux-lab-scratch`).

## 6. Common Errors & Diagnosis
- **`docker: permission denied` on Linux host:** User is not in `docker` group or daemon is stopped (`sudo systemctl status docker`).
- **WSL2 lacks `systemd`:** Check `/etc/wsl.conf` contains `[boot]\nsystemd=true`, then run `wsl --shutdown` on Windows.

## 7. Safety Warnings & Cleanup
> **Safety:** Never run destructive labs (`rm -rf`, `dd`, `mkfs`, `iptables -F`, `systemctl disable`) on your primary host OS. Snapshot your VM before security/boot labs (`Lab 08`, `Lab 11`, `Lab 13`, `Lab 14`).
- Cleanup container: type `exit` (`--rm` removes the container automatically).

## 8. Further Challenges & Interview Relevance
- Compare `ps -p 1 -o comm` inside Docker vs inside a VM and explain why `systemd` vs entrypoint PID 1 differs (Module 02 & Module 08).
