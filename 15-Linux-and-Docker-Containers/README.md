# Module 15: Linux and Docker Containers

**Difficulty:** Advanced | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [Container Namespaces, cgroups & Mount Explorer](../interactive/index.html#docker) | **Linked Lab:** [Lab 12 — Docker Linux Fundamentals](../labs/12-Docker-Linux-Fundamentals/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Explain how containers share the host Linux kernel via **namespaces** (visibility) and **cgroups** (resource limits), contrasting them with virtual machines.
2. Trace how **`overlay2`** merges immutable read-only image layers with an ephemeral writable container layer.
3. Operate core Docker CLI workflows (`run`, `ps`, `logs`, `exec`, `inspect`, `stats`, volumes vs bind mounts) safely.
4. Diagnose container failures (`Exit 137` OOM, `Exit 143` `SIGTERM`, port conflicts, mount UID permissions, daemon logs) at the Linux host level.
5. Connect Linux container primitives directly to Kubernetes Pod architecture (`pause` container, QoS throttling/OOM, PVC mounts, CoreDNS).

## Prerequisites

- [Module 08](../08-Process-Management/README.md), [Module 09](../09-Memory-CPU-and-Performance/README.md), [Module 10](../10-Linux-Networking-and-DNS/README.md), and [Module 14](../14-Linux-Security/README.md).

---

## 1. Introduction & Mental Model

A Linux container is **not** a mini virtual machine with its own kernel. When you run `docker run nginx`, the host Linux kernel launches ordinary Linux processes wrapped inside isolated **namespaces** (so the process sees its own PID 1, network interface, hostname, and root filesystem), governed by **cgroups** (so it cannot starve host CPU or RAM), backed by an **OverlayFS** union filesystem.

From the host OS perspective, `ps aux` shows the containerized `nginx` processes running directly on the host kernel!

---

## 2. Core Concepts

- **Linux Namespaces (Isolation — *What a process can see*):**
  - `pid`: Separate PID tree (host PID `1842` appears as `PID 1` inside the container).
  - `net`: Separate network interfaces (`eth0`), IP stack, routing table, and port bindings (connected to `docker0` bridge via a virtual `veth` pair).
  - `mnt`: Separate mount table (`rootfs` from image layers).
  - `uts` (hostname), `ipc` (shared memory), `user` (UID/GID remapping in rootless containers).
- **Control Groups / cgroups v1 & v2 (Limits — *How much a process can use*):** Enforces CPU shares/quotas (`--cpus`), hard memory ceilings (`--memory`), PID limits (`--pids-limit` to stop fork bombs), and block I/O weights. Exceeding CPU causes throttling; exceeding memory causes a cgroup **OOM kill (`Exit 137`)**.
- **Image Layers & `overlay2`:** An image is a stack of immutable read-only layers (`lowerdir`). Starting a container mounts a thin writable scratch layer (`upperdir`) on top via Copy-on-Write (`merged`). Deleting the container discards `upperdir` completely.
- **Named Volumes vs Bind Mounts:**
  - **Named Volume (`-v appdata:/var/lib/data`):** Managed by Docker under `/var/lib/docker/volumes/`; portable across container recreations and independent of host directory layout.
  - **Bind Mount (`-v /host/dir:/container/dir`):** Maps a specific host path directly into the container `mnt` namespace. Great for local development/config, but vulnerable to **host/container UID/GID permission mismatches** and SELinux relabeling issues (`:Z`/`:z` on RHEL).

---

## 3. Internal Working / Execution Model

1. **Docker Architecture (`docker` CLI → `dockerd` → `containerd` → `runc`):** `dockerd` (supervised by host `systemd`) pulls image tarballs, mounts `overlay2`, delegates lifecycle to `containerd` and OCI runtime `runc`, which configures Linux namespaces + cgroups and invokes `exec` on the container entrypoint.
2. **Container Networking (`veth` + `bridge` + NAT):** Each container on the default `bridge` network receives a `veth` pair: one end inside the container's `net` namespace (`eth0`), the other attached to `docker0` on the host. `-p 8080:80` configures `iptables`/`nftables` DNAT rules mapping host port `8080` to container IP port `80`.
3. **Kubernetes Node Primitives:** A Kubernetes **Pod** creates one shared `pause` container holding the Pod's `net` and `ipc` namespaces so sidecar and app containers share `localhost` and one Pod IP, while keeping separate `mnt` and `pid` isolation (unless `shareProcessNamespace: true`). Kubernetes Pod CPU/Memory limits translate straight into cgroup quotas (`cpu.max`) and limits (`memory.max`) on the Linux worker node!

---

## 4. Visual Explanation

![Hypervisor Virtual Machines vs Shared-Kernel Linux Containers (namespaces, cgroups, overlay2)](../assets/diagrams/15-visual.svg)

*Figure: Side-by-side comparison of VM hypervisors against shared-kernel containers powered by namespaces, cgroups v2, and `overlay2`.*

![Cloud VM and Container Host Linux Stack](../assets/illustrations/cloud-devops-linux-stack.svg)

*Figure: Mapping Linux host subsystems (`systemd`, `overlay2`, `veth`, cgroups) onto Docker hosts and Kubernetes worker nodes.*

```mermaid
flowchart LR
    CLI["docker run -d -p 8080:80"] --> DAEMON["dockerd -> containerd -> runc"]
    DAEMON --> NS["Namespaces: pid, net, mnt, uts, ipc"]
    DAEMON --> CG["cgroups v2: cpu.max, memory.max, pids.max"]
    DAEMON --> FS["overlay2: RO image layers + RW upperdir"]
    NS --> KERN["Shared Host Linux Kernel"]
    CG --> KERN
    FS --> KERN
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `docker version` / `info` | Verify client, daemon, cgroup & storage driver | `docker info \| grep -E 'Storage Driver\|Cgroup'` | `docker` group / `sudo` | Note: Membership in `docker` group grants root-equivalent host capabilities |
| `docker run` | Create & start container | `docker run -d --name web -p 8080:80 -v data:/data nginx:alpine` | `docker` group / `sudo` | Add `--read-only` + non-root `--user` in hardened workloads; check host port conflicts (`ss -tulpn`) |
| `docker ps` / `logs` | List containers & read stdout/stderr | `docker ps -a`, `docker logs --tail 100 -f web` | `docker` group / `sudo` | Stopped/crashed containers only appear with `-a`; apps must log to stdout/stderr (not hidden files inside container) |
| `docker exec` | Run diagnostic shell inside running container | `docker exec -it web sh` | `docker` group / `sudo` | Minimal distroless images lack `sh`; debug via ephemeral sidecar or host `nsenter` (`sudo`) |
| `docker inspect` / `stats` | View exit code, OOM status, mounts & live cgroup stats | `docker inspect web`, `docker stats --no-stream` | `docker` group / `sudo` | Check `.State.OOMKilled` and `.State.ExitCode` (`137` vs `1`) immediately on crash loops |
| `lsns` / `systemd-cgls` | Inspect Linux namespaces & cgroups on host | `sudo lsns`, `systemd-cgls` | `sudo` for full visibility | Proves containers are visible Linux kernel processes |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** matching standard Docker CLI and Linux `runc`/`overlay2` output.

```bash
# 1. Run disposable container, verify state, port binding, and inspect exit status
$ docker run -d --name demo-web -p 8080:80 --memory=128m nginx:alpine
$ docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
# Illustrative example output:
# NAMES      STATUS                    PORTS
# demo-web   Up 12 seconds             0.0.0.0:8080->80/tcp

$ docker inspect demo-web --format "Exit={{.State.ExitCode}} OOM={{.State.OOMKilled}} PID={{.State.Pid}}"
# Illustrative example output:
# Exit=0 OOM=false PID=4512

# 2. Clean up safely after exercise
$ docker stop demo-web && docker rm demo-web
```

**Interpretation:**
- `PID=4512` is the real Linux host PID of the container's entrypoint (even though `ps` inside the container shows `PID 1`).
- Checking `.State.OOMKilled` distinguishes an application crash (`Exit=1`, `OOM=false`) from hitting the `--memory=128m` cgroup ceiling (`Exit=137`, `OOM=true`).

---

## 7. Distribution & Runtime Considerations

- **Storage Driver & XFS `ftype=1`:** Docker's default `overlay2` driver requires `d_type` support (`ftype=1` on RHEL/XFS filesystems; default on modern RHEL 8/9 and Ubuntu `ext4`).
- **Rootless Containers & Podman:** RHEL/Rocky commonly favor **Podman** (daemonless, rootless by default via user namespaces), while Ubuntu/Docker servers run `dockerd` under `systemd` (or Docker rootless mode).
- **Log Rotation on Docker Hosts:** By default, Docker's `json-file` logging driver does **not** cap log file size under `/var/lib/docker/containers/`, which can fill `/var` completely on noisy apps! Configure `"log-driver": "json-file"` with `"max-size"` and `"max-file"` in `/etc/docker/daemon.json`.

---

## 8. Cloud, DevOps & SRE Relevance

- **Non-Root Containers (`USER`):** Add a dedicated `USER 10001:10001` in Dockerfiles so container escapes or writable bind-mount bugs do not run as UID `0` (`root`).
- **Docker Disk Exhaustion:** Unused images, stopped containers, build cache, and unrotated container JSON logs consume `/var/lib/docker`. Inspect `docker system df` and `du -xhd1 /var/lib/docker` before blindly running `docker system prune -a` (which deletes unused images/caches you may need!).
- **Kubernetes Node Troubleshooting:** When a Pod shows `OOMKilled` or `DiskPressure`, remember you are inspecting Linux cgroup `memory.max`, `overlay2` ephemeral storage, and node `systemd`/`containerd` health (`journalctl -u kubelet -u containerd`).

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** A freshly deployed container starts and exits in 1 second (`Restarting` / `Exited (1)`), and another container cannot write to `-v /srv/uploads:/app/uploads`.

1. **Triage Container A (Immediate Exit):**
   - Run `docker ps -a`, `docker logs --tail 50 <name>`, and `docker inspect <name> --format '{{.State.ExitCode}} {{.State.Error}}'`.
   - Common causes: bad config/missing env var (`Exit 1`), missing executable or wrong CPU architecture (`exec format error` when running `amd64` binary on `arm64`), or `OOMKilled` (`Exit 137`).
2. **Triage Container B (Bind-Mount `Permission denied`):**
   - Check container user (`docker exec` or image `USER`, e.g., `uid=10001`) vs host folder permissions (`ls -ldn /srv/uploads`). Align host directory ownership/group permissions cleanly (or SELinux `:Z` on RHEL) instead of running `chmod 777`.

---

## 10. Hands-on Exercises

Complete [Lab 12 — Docker Linux Fundamentals](../labs/12-Docker-Linux-Fundamentals/README.md):
1. Run an `nginx:alpine` container with a named volume and port mapping, inspect `docker logs`, `docker stats --no-stream`, and `docker inspect`.
2. Verify data persistence across container removal and recreation when using a **named volume** vs losing ephemeral files written inside the container's writable `overlay2` layer.
3. From the host, locate the container's host PID via `docker inspect` and compare `ps -ef` on the host vs inside `docker exec`.

---

## 11. Interview Questions (With Answers)

1. **How do Docker containers differ from virtual machines?**
   - *Answer:* VMs virtualize hardware via a hypervisor and boot a separate guest kernel + OS per VM. Containers share the **host Linux kernel**, using namespaces to isolate process/network/mount views and cgroups to cap CPU/RAM/PIDs, resulting in near-instant startup and minimal overhead.
   - *Follow-up:* Can you run a native Windows kernel binary inside a Linux container on a Linux host? *(No — containers require ABI compatibility with the shared host kernel.)*

2. **What is the difference between a Docker named volume and a bind mount?**
   - *Answer:* Named volumes are managed by Docker inside `/var/lib/docker/volumes/` and work independently of host filesystem paths; bind mounts map an explicit host directory directly into the container, making host UID/GID permissions and SELinux labels the operator's responsibility.

3. **A container exits with code `137`. What happened and how do you confirm?**
   - *Answer:* `137` (`128 + 9`) means `SIGKILL` — frequently triggered by the kernel OOM killer hitting the container's cgroup memory limit (or `docker stop` timing out). Confirm via `docker inspect --format '{{.State.OOMKilled}}'` and `sudo dmesg -T | grep -i oom`.

---

## 12. Knowledge Check

1. **Which Linux kernel feature enforces a container's `--memory=512m` limit?**
   - A) `pid` namespace  B) `overlay2`  C) `cgroups`  D) `net` namespace
   - **Answer: C.** Control groups (`cgroups`) account for and limit resource consumption; namespaces only isolate visibility.

2. **Where do changes written inside a container (outside any volume/mount) get stored, and what happens on `docker rm`?**
   - A) Stored in the base image layer permanently  B) Stored in the `overlay2` writable `upperdir` and discarded on `docker rm`  C) Stored in `/etc/fstab`  D) Stored in `systemd-journald`
   - **Answer: B.** Image layers are read-only; container writes live in the ephemeral writable layer.

---

## 13. Quick Revision

- **Namespaces** = visibility (`pid`, `net`, `mnt`, `uts`, `ipc`, `user`); **cgroups** = limits (CPU/RAM/PIDs/IO); **`overlay2`** = RO image layers + RW scratch layer.
- Exit `137` = `SIGKILL` / cgroup OOM; Exit `143` = `SIGTERM`.
- Always check host disk (`/var/lib/docker`), container log limits, and UID/GID alignment on bind mounts.

---

## 14. Official Technical References

- Docker Storage (`overlay2`), Volumes, Networking & Daemon Docs: https://docs.docker.com/
- Linux Kernel Namespaces (`namespaces(7)`) & Control Groups (`cgroups(7)`): https://man7.org/linux/man-pages/
- Linux Kernel `cgroup-v2` Admin Guide: https://docs.kernel.org/
- Kubernetes Pod & Container Resource Management: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 14: Linux Security](../14-Linux-Security/README.md) | [Module Map](../MODULE-MAP.md) | [Docker Isolation Explorer](../interactive/index.html#docker) | [Lab 12](../labs/12-Docker-Linux-Fundamentals/README.md) | [Module 16: Linux Troubleshooting →](../16-Linux-Troubleshooting/README.md) |
