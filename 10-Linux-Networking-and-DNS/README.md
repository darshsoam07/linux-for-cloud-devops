# Module 10: Linux Networking and DNS

**Difficulty:** Intermediate | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [DNS, CIDR, TCP & Port Explorer](../interactive/index.html#networking) | **Linked Lab:** [Lab 07 — Networking & DNS](../labs/07-Networking/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Inspect network links, IP addresses, neighbor ARP tables, and kernel routes (`ip addr`, `ip link`, `ip route`, `ip neigh`).
2. Calculate IPv4 CIDR network/broadcast/usable ranges accurately.
3. Trace Linux DNS resolution through `/etc/nsswitch.conf`, `/etc/hosts`, `systemd-resolved`, and `/etc/resolv.conf` (`getent`, `dig`).
4. Distinguish **connection refused (`RST`)** from **connection timed out (dropped)** using `ss -tulpn`, `lsof -i`, and `curl -Iv`.
5. Separate Cloud Security Groups / NACLs from Linux host firewalls (`ufw`/`firewalld`/`nftables`), and operate SSH/SCP securely.

## Prerequisites

- [Module 01: Linux Fundamentals](../01-Linux-Fundamentals/README.md) and [Module 08: Process Management](../08-Process-Management/README.md).

---

## 1. Introduction & Mental Model

Every remote connection traverses distinct layers: **Name Resolution (DNS) → Kernel Routing & L2 Neighbor → External Cloud Controls (SG/NACL) → Host Firewall → TCP 3-Way Handshake → Listening Socket → TLS/Application**.

Isolating which layer failed turns vague "network is down" tickets into crisp 2-minute diagnoses. Remember:
- **DNS succeeding** proves only that a name mapped to an IP — nothing about TCP reachability.
- **ICMP `ping` failing** proves only that ICMP echo failed or is filtered — HTTPS (TCP 443) may still work fine.

---

## 2. Core Concepts

- **Interfaces & Routing (`iproute2`):** `ip` replaced deprecated `ifconfig` and `route`. `ip route get <DEST_IP>` shows the exact outgoing NIC, source IP, and gateway the kernel will pick.
- **IPv4 CIDR Subnetting:** `/N` fixes `N` network bits and `32 - N` host bits (e.g., `/24` = 256 addresses, mask `255.255.255.0`, 254 standard usable; `/26` = 64 addresses, mask `255.255.255.192`). Cloud VPCs (like AWS) also reserve extra addresses per subnet (5 IPs: network, VPC router, DNS, future use, broadcast).
- **Sockets (`ss` / `lsof`):**
  - Binding to `0.0.0.0:80` (or `[::]:80`) accepts external traffic on all interfaces.
  - Binding to `127.0.0.1:8080` accepts **loopback traffic only** — external hosts get `Connection refused` even if firewalls allow port 8080!
- **DNS Resolution Path:** `getent hosts name` follows `/etc/nsswitch.conf` (`files` `/etc/hosts` → `resolve` / `dns` via `/etc/resolv.conf`). `dig` queries DNS servers directly, bypassing `/etc/hosts` and NSS!
- **SSH & Key Transport:** SSH runs over TCP port 22 by default, authenticates via Ed25519/RSA key pairs (`~/.ssh/id_ed25519` at mode `600`), and transfers files securely via `scp` / `sftp` / `rsync -e ssh`.

---

## 3. Internal Working / Execution Model

1. **TCP 3-Way Handshake & Failure Modes:**
   - Client sends `SYN` → Server listening on port replies `SYN-ACK` → Client sends `ACK`.
   - **Connection Timed Out:** `SYN` gets no reply — dropped silently by firewall/Security Group, missing route, or asymmetric return path.
   - **Connection Refused:** Packet reached the destination host, firewall allowed it, and the remote kernel replied with TCP `RST` because **no socket is listening on that IP:port**.
2. **Cloud SG vs Host Firewall:** Cloud Security Groups (stateful) and Subnet NACLs (stateless) evaluate packets at the virtual network fabric *before* packets even hit the guest Linux NIC (`eth0`/`ens5`). The guest firewall (`ufw`/`nftables`/`firewalld`) filters inside Linux afterward. **Both** must permit the flow.

---

## 4. Visual Explanation

![Linux networking packet path across DNS, routing, Cloud SG, host firewall, and TCP sockets](../assets/diagrams/10-visual.svg)

*Figure: End-to-end packet and lookup path distinguishing DNS failure, timeouts (drops), and connection refused (`RST`).*

```mermaid
flowchart LR
    APP["Client (curl / ssh)"] --> DNS["1. DNS: getent / dig"]
    DNS --> RT["2. Route: ip route get"]
    RT --> SG["3. Cloud SG / NACL"]
    SG --> FW["4. Host Firewall (ufw/nft)"]
    FW --> TCP["5. TCP SYN/ACK -> ss -tulpn"]
```

![Illustrative Terminal Breakdown of ss -tulpn and ip route](../assets/terminal/ss-ip-dns-anatomy.svg)

*Figure: Annotated illustrative breakdown contrasting `0.0.0.0:80` vs `127.0.0.1:5432` socket bindings and `ip route` defaults.*

---

## 5. Important Commands & Syntax

| Command | Purpose | Syntax & Key Options | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `ip` | Inspect interfaces, IPs & routes | `ip -br addr`, `ip link`, `ip route`, `ip route get 1.1.1.1` | Read: user; Edit: `sudo` | Replacing default route remotely can sever SSH immediately |
| `ss` | Inspect sockets & listeners | `ss -tulpn` (TCP/UDP listening numeric + proc), `ss -tan` | User (`sudo` for all `-p` names) | Preferred modern replacement for `netstat` |
| `lsof -i` | Map open ports to PIDs | `sudo lsof -i :8080` | `sudo` for other users | Requires `lsof` installed |
| `getent` / `dig` | Test OS NSS vs direct DNS | `getent hosts example.com`, `dig @8.8.8.8 example.com` | Normal user | `dig` ignores `/etc/hosts`; `getent` mirrors real app resolution |
| `curl` | Probe HTTP/HTTPS & TLS | `curl -Iv https://example.com`, `--connect-timeout 5` | Normal user | Shows DNS IP, TLS handshake, HTTP status headers |
| `ping` / `tracepath` | ICMP reachability & hop MTU | `ping -c 4 IP`, `tracepath host` | Normal user | Filtered ICMP causes false negatives; test TCP directly with `curl`/`nc -zv` |
| `ssh`, `ssh-keygen`, `scp` | Encrypted login & file copy | `ssh -i ~/.ssh/key.pem user@host`, `ssh-keygen -t ed25519` | Normal user | Key permissions looser than `600` fail OpenSSH validation |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** matching standard `iproute2`, `ss`, `dig`, and `curl` output. Exact interface names (`eth0`/`ens5`), IPs, and PIDs vary per host.

```bash
# 1. Inspect interface addresses and kernel routing path (Normal user)
$ ip -br addr
# Illustrative example output:
# lo               UNKNOWN        127.0.0.1/8 ::1/128
# ens5             UP             10.0.1.42/24 fe80::10/64

$ ip route get 1.1.1.1
# Illustrative example output:
# 1.1.1.1 via 10.0.1.1 dev ens5 src 10.0.1.42 uid 1000

# 2. Check listening TCP/UDP sockets and owning processes (Administrative for full -p)
$ sudo ss -tulpn
# Illustrative example output:
# Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
# tcp   LISTEN 0      511         0.0.0.0:80         0.0.0.0:*    users:(("nginx",pid=1420,fd=6))
# tcp   LISTEN 0      128       127.0.0.1:8080       0.0.0.0:*    users:(("node",pid=2010,fd=19))

# 3. Verify NSS resolution vs explicit DNS query (Normal user)
$ getent hosts api.internal.example
$ dig +short example.com
```

**Interpretation:**
- `ip -br addr` confirms link `ens5` is `UP` with `/24` IP `10.0.1.42`.
- `ss -tulpn` reveals why port `80` is reachable from other hosts (`0.0.0.0:80`) while port `8080` refuses external clients (`127.0.0.1:8080` accepts local loopback connections only — e.g., behind an Nginx reverse proxy).

---

## 7. Distribution Differences

| Aspect | Ubuntu / Debian | RHEL / Rocky / AlmaLinux |
|---|---|---|
| **Primary Network Config** | Netplan YAML under `/etc/netplan/*.yaml` (`sudo netplan apply`) | NetworkManager (`nmcli`, `/etc/NetworkManager/system-connections/`) |
| **DNS Stub Resolver** | `systemd-resolved` (`/etc/resolv.conf` → `127.0.0.53`, check `resolvectl status`) | NetworkManager + `/etc/resolv.conf` (or `systemd-resolved` optional) |
| **Default Host Firewall** | `ufw` (over `nftables`/`iptables`) | `firewalld` (over `nftables`) |

---

## 8. Cloud, DevOps & SRE Relevance

- **AWS VPC DNS (`169.254.169.253` / `.2`) & CoreDNS:** Inside AWS VPCs, DNS points to the VPC resolver (`.2` of VPC CIDR or `169.254.169.253`). Inside Kubernetes pods, `/etc/resolv.conf` points to the cluster CoreDNS service IP; high `ndots:5` settings can multiply DNS queries if short names are used.
- **Security Groups vs NACLs vs Host Firewalls:** AWS Security Groups are stateful (allowing inbound TCP 443 automatically allows return packets); Network ACLs are stateless (requiring explicit ephemeral `1024–65535` outbound/inbound rules). Always inspect all three layers before declaring a host problem.
- **Reverse Proxy Bindings:** Application servers intentionally bind to `127.0.0.1:8080` when Nginx/Envoy terminates TLS on `0.0.0.0:443`. Changing to `0.0.0.0:8080` bypasses the proxy unless intended.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** External users receive `Connection timed out` on port `443` of a newly deployed EC2 web VM, even though `curl -I http://127.0.0.1:443` works locally on the VM.

1. **Evidence Sequence:**
   - Run `sudo ss -tulpn | grep :443` → confirms Nginx listens on `0.0.0.0:443` (not `127.0.0.1`).
   - Run `sudo ufw status` (Ubuntu) or `sudo firewall-cmd --list-all` (RHEL) → host firewall allows `443/tcp`.
   - Inspect AWS Security Group inbound rules and Subnet NACL → inbound `443/tcp` was missing from the Security Group!
2. **Safe Fix:** Add inbound `TCP 443` on the Security Group scoped to the load balancer / allowed CIDR, then verify externally with `curl -Iv https://<host>`.

---

## 10. Hands-on Exercises

Complete [Lab 07 — Networking & DNS](../labs/07-Networking/README.md):
1. Inspect `ip -br addr`, `ip route`, and `cat /etc/resolv.conf`.
2. Start a harmless non-privileged local HTTP test server (`python3 -m http.server 8090 --bind 127.0.0.1`), verify its socket via `ss -tulpn`, probe it with `curl -I http://127.0.0.1:8090`, then stop it.
3. Practice `/24`, `/26`, and `/28` CIDR calculations in the [Interactive Networking Explorer](../interactive/index.html#networking).

---

## 11. Interview Questions (With Answers)

1. **What is the difference between `Connection refused` and `Connection timed out`?**
   - *Answer:* `Connection refused` means packets reached the target host and its kernel replied with TCP `RST` because no process is listening on that IP:port (or it is bound only to `127.0.0.1`). `Connection timed out` means no reply returned — packets are typically dropped by a firewall, Security Group, NACL, or routing blackhole.

2. **Why can `dig example.com` succeed while `ping example.com` fails, or `getent hosts db` return a different IP than `dig db`?**
   - *Answer:* `dig` tests DNS directly and ignores `/etc/hosts` and NSS order, whereas `getent hosts` uses `/etc/nsswitch.conf` (reading `/etc/hosts` first). And `ping` failing can simply mean ICMP is filtered while TCP services remain reachable.

3. **Why did a teammate get `Connection refused` on port `8080` when `ss -tulpn` shows `127.0.0.1:8080` listening?**
   - *Answer:* The service bound exclusively to the loopback address (`127.0.0.1`) rather than `0.0.0.0` or the host NIC IP.

---

## 12. Knowledge Check

1. **How many total IPv4 addresses exist in a `/26` subnet?**
   - A) `32`  B) `64`  C) `128`  D) `256`
   - **Answer: B.** $2^{32-26} = 2^6 = 64$ total addresses (62 standard usable; fewer in cloud VPCs with provider reservations).

2. **Which command shows the exact kernel route, interface, and source IP chosen for `10.20.30.40`?**
   - A) `ss -tulpn`  B) `ip route get 10.20.30.40`  C) `dig 10.20.30.40`  D) `hostname -I`
   - **Answer: B.** `ip route get` queries the kernel routing decision table for that destination.

---

## 13. Quick Revision

- Triage order: `ip link` → `ip addr` → `ip route get` → `getent`/`dig` → `ss -tulpn` → host firewall + Cloud SG/NACL → `curl -Iv`.
- `0.0.0.0:PORT` = all interfaces; `127.0.0.1:PORT` = loopback only.
- Timeout = silent drop/route issue; Refused = host reachable, port closed.
- Use `ed25519` SSH keys (`chmod 600`) and separate Cloud SG rules from host firewall checks.

---

## 14. Official Technical References

- Linux man-pages (`ip(8)`, `ip-route(8)`, `ss(8)`, `resolv.conf(5)`, `ssh(1)`): https://man7.org/linux/man-pages/
- Ubuntu Server Networking & UFW: https://ubuntu.com/server/docs
- Red Hat Networking & Firewalld: https://docs.redhat.com/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 09: Memory, CPU & Performance](../09-Memory-CPU-and-Performance/README.md) | [Module Map](../MODULE-MAP.md) | [Network, DNS & CIDR Explorer](../interactive/index.html#networking) | [Lab 07](../labs/07-Networking/README.md) | [Module 11: Services, Logs & Administration →](../11-Services-Logs-and-System-Administration/README.md) |
