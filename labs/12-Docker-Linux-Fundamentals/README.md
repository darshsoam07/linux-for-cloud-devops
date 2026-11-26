# Lab 12: Docker & Linux Container Primitives

**Difficulty:** Advanced | **Estimated Effort:** ~45–60 minutes *(estimate)* | **Related Module:** [Module 15 — Linux & Docker Containers](../../15-Linux-and-Docker-Containers/README.md)

---

## 1. Objective & Learning Outcomes
Run a non-privileged Nginx container, inspect its logs, port mapping, host PID, and cgroup stats, prove data persistence via named volumes vs ephemeral `overlay2` layers, and observe cgroup memory behavior safely.

## 2. Prerequisites & Environment Assumptions
- Local Docker Engine or Docker Desktop (`docker info` works).

## 3. Concepts Covered
Docker CLI (`run`, `ps -a`, `logs`, `exec`, `inspect`, `stats`), Linux namespaces (`pid`, `net`, `mnt`), cgroups (`--memory`), `overlay2` writable layer vs named volumes.

## 4. Step-by-Step Instructions
```bash
# 1. Inspect Docker storage & cgroup driver
$ docker info | grep -E 'Storage Driver|Cgroup Version|Cgroup Driver'

# 2. Create a named volume and run a resource-capped web container
$ docker volume create lab12-html
$ docker run -d --name lab12-web -p 8088:80 --memory=128m --cpus=0.5 \
  -v lab12-html:/usr/share/nginx/html nginx:alpine

# 3. Write test content, verify HTTP response, and inspect host PID vs container PID 1
$ docker exec lab12-web sh -c 'echo "persisted-via-volume" > /usr/share/nginx/html/index.html'
$ curl -s http://127.0.0.1:8088/
$ docker logs --tail 5 lab12-web
$ docker stats --no-stream lab12-web
$ docker inspect lab12-web --format 'HostPID={{.State.Pid}} Exit={{.State.ExitCode}} OOM={{.State.OOMKilled}}'

# 4. Recreate container reusing the same volume to prove persistence
$ docker rm -f lab12-web
$ docker run -d --name lab12-web2 -p 8088:80 -v lab12-html:/usr/share/nginx/html nginx:alpine
$ curl -s http://127.0.0.1:8088/
```

## 5. Expected Results & Verification
> **Illustrative example output:**
```text
persisted-via-volume
HostPID=18422 Exit=0 OOM=false
```
Even after deleting `lab12-web`, `lab12-web2` still serves `persisted-via-volume` because named volume data lives independently of container `overlay2` layers.

## 6. Common Errors & Diagnosis
- **`Bind for 0.0.0.0:8088 failed: port is already allocated`:** Check host listeners with `ss -tulpn | grep 8088` and pick a free host port.
- **Permission denied on bind mount (`-v /host:/container`):** Check container `id` UID vs host directory owner (`ls -ldn /host`).

## 7. Safety Warnings & Cleanup
> **Warning:** Confirm container/volume names before removing. Avoid running `docker system prune -a --volumes` indiscriminately on shared workstations.
```bash
$ docker rm -f lab12-web2
$ docker volume rm lab12-html
```

## 8. Further Challenges & Interview Relevance
- Challenge: On a Linux host, run `ps -ef | grep nginx` on the host while the container runs, proving container processes share the host kernel!
- Interview link: Directly backs namespaces vs cgroups vs `overlay2` and Exit `137` debugging questions.
