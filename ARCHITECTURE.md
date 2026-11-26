# Repository Architecture & Design Decisions

This document explains the engineering and pedagogical architecture of `linux-for-cloud-devops`.

---

## 1. Documentation-First Single Source of Truth

- **Choice:** Plain GitHub-Flavored Markdown (`README.md` per module and per hands-on lab) serves as the canonical educational source.
- **Rationale:** Markdown renders cleanly directly on GitHub, requires no build pipeline to read or review, preserves clean diffs, and avoids `node_modules` or external static-site-generator dependencies when plain Markdown plus a lightweight offline interactive portal meets all functional goals.

---

## 2. Visual Asset Architecture

- **Choice:** Pure inline XML **SVG** (`assets/diagrams/`, `assets/illustrations/`, `assets/terminal/`) paired with embedded **Mermaid** diagrams inside Markdown.
- **Rationale:**
  - SVGs remain sharp at any zoom across desktop and mobile viewports, keep repository weight small, and support screen readers via `role="img"`, `aria-labelledby`, `<title>`, and `<desc>`.
  - Zero remote dependencies (no external font imports or `<image href="https://...">`) guarantee full offline usability.
  - Raster screenshots (`assets/screenshots/`) are reserved strictly for genuine non-fabricated verification captures with all secrets redacted.

---

## 3. Offline Interactive Platform (`interactive/`)

- **Choice:** Semantic **HTML5**, responsive **CSS3**, and modular **vanilla JavaScript** loaded with classic `<script defer>` tags under a single `window.LinuxLab` namespace.
- **Critical `file://` Engineering Decision:** Browser ES modules (`<script type="module">`) trigger CORS errors in Chromium, Edge, and Firefox when opened directly from disk (`file:///.../interactive/index.html`). Classic deferred scripts work identically both from `file://` and from a local HTTP server without requiring a bundler or backend.
- **Modular Structure:**
  - `interactive/css/styles.css` — High-contrast theme, responsive CSS grids, `:focus-visible` rings, and `prefers-reduced-motion` support.
  - `interactive/js/` — Local persistence (`progress.js`), routing/module roadmap (`navigation.js`), and dashboard bootstrap (`app.js`).
  - `interactive/components/` — Core explorers and calculators (distro selector, command anatomy, kernel/user-space & boot explorer, FHS path resolver, full permission/special-bits/`umask`/ACL calculator).
  - `interactive/simulations/` — Operational simulators (process lifecycle/signals, DNS/CIDR/TCP/port triage, `systemd`/logs, Bash quoting/exit-code/pipelines, cron builder, SSH/firewall reasoning, Docker namespaces/cgroups/mounts, SRE diagnostic decision trees).
  - `interactive/quizzes/` — Categorized module and interview assessments with distractor explanations and module doc links.
- **Consolidation of Prototype:** Functionality from the earlier `visual-lab/` prototype has been migrated into `interactive/index.html` so the repository maintains one canonical, non-duplicated interactive application.

---

## 4. Security, Privacy & Execution Boundaries

- **Zero backend / zero tracking:** No user accounts, databases, analytics, API keys, or runtime network calls.
- **Browser simulation safety:** Interactive components never invoke host shell commands; all interactive outputs are explicitly labeled as deterministic browser simulations, while live practice runs inside isolated VMs, WSL2, or disposable containers as guided in `labs/`.
- **Local storage:** Progress (completed modules, completed labs, and quiz states) persists strictly in browser `localStorage` under `linux_cloud_devops_progress_v1`, degrades gracefully when storage is blocked, and provides a confirmation-guarded reset control.

---

## 5. Quality Assurance Tooling (`scripts/`)

- `scripts/validate_repo.py` — Checks required directories/files, non-empty module/lab guides, internal Markdown links, local image paths, SVG XML validity and `<title>`/`<desc>` accessibility tags, HTML/JS reference integrity, secret patterns, and publication-policy scans.
- `scripts/verify_interactive.mjs` — Validates JS syntax and executes deterministic Node.js unit tests on permission math (including special bits, `umask`, and ACL mask evaluation), CIDR subnetting, cron parsing, and quiz grading.
- `scripts/validate_scripts.sh` — Runs `bash -n` (and `shellcheck` when installed) across repository shell scripts.
- `scripts/package_repo.py` — Creates clean distribution ZIP archives outside the repository folder excluding `.git`, caches, virtual environments, and secrets.
