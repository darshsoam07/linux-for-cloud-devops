# Lab 07: Linux Networking, Sockets & DNS

**Difficulty:** Intermediate | **Estimated Effort:** ~40 minutes *(estimate)* | **Related Module:** [Module 10 — Linux Networking & DNS](../../10-Linux-Networking-and-DNS/README.md)

---

## 1. Objective & Learning Outcomes
Inspect interfaces, routes, DNS resolution (`getent` vs `dig`), and listening sockets (`ss -tulpn`), and contrast loopback-only (`127.0.0.1`) vs wildcard (`0.0.0.0`) service bindings safely.

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM, WSL2, or container with `iproute2`, `curl`, `python3`, and optional `dnsutils`/`bind-utils`.

## 3. Concepts Covered
`ip -br addr`, `ip route get`, `ss -tulpn`, `getent hosts`, `dig`, `curl -Iv`, loopback vs wildcard bind addresses.

## 4. Step-by-Step Instructions
```bash
# 1. Inspect interfaces, routing, and DNS configuration
$ ip -br addr
$ ip route
$ ip route get 1.1.1.1
$ cat /etc/resolv.conf
$ getent hosts example.com

# 2. Launch a temporary unprivileged HTTP server bound ONLY to loopback 127.0.0.1:8090
$ mkdir -p ~/lab07-net && printf 'ok\n' > ~/lab07-net/index.html
$ python3 -m http.server 8090 --bind 127.0.0.1 --directory ~/lab07-net >/dev/null 2>&1 &
$ HTTP_PID=$!
$ sleep 1

# 3. Inspect listening socket and test with curl
$ ss -tulpn | grep 8090
$ curl -Iv http://127.0.0.1:8090/
$ kill -TERM "$HTTP_PID"
$ wait "$HTTP_PID" 2>/dev/null || true
```

## 5. Expected Results & Verification
> **Illustrative example output:**
```text
tcp  LISTEN 0  5  127.0.0.1:8090  0.0.0.0:*  users:(("python3",pid=...,fd=3))
HTTP/1.0 200 OK
```
Confirm after `kill -TERM "$HTTP_PID"` that `ss -tulpn | grep 8090` returns empty.

## 6. Common Errors & Diagnosis
- **`Address already in use`:** Port 8090 is occupied; inspect with `ss -tulpn | grep 8090` or choose another non-privileged port (`>1024`).
- **`getent` works for `localhost` while `dig` fails:** `getent` reads `/etc/hosts`; `dig` bypasses `/etc/hosts`.

## 7. Safety Warnings & Cleanup
> **Warning:** Bind test servers to `127.0.0.1` unless testing explicit LAN reachability inside an isolated VM network.
```bash
$ rm -rf ~/lab07-net
```

## 8. Further Challenges & Interview Relevance
- Challenge: Probe an unused loopback port (`curl -Iv http://127.0.0.1:59999`) to observe instant `Connection refused` (`RST`) vs an unroutable drop timeout.
- Interview link: Core layer-by-layer debugging sequence (`ip` → `getent`/`dig` → `ss` → firewall/SG → `curl`).
