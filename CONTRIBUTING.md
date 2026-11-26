# Contributing

Thank you for helping improve **Linux for Cloud & DevOps** (`darshsoam07/linux-for-cloud-devops`).

---

## Core Authoring Principles

1. **Evidence and accuracy first:** Verify commands, flags, defaults, and distribution behaviors against authoritative manuals (`man7.org`, GNU documentation, kernel docs, Ubuntu/Red Hat docs, `systemd` manuals, AWS/Docker/Kubernetes docs) or a safe isolated test environment.
2. **Honest output labeling:** Clearly distinguish commands actually executed in a known environment from illustrative outputs. Never fabricate command output, version details, or test passes.
3. **Distribution awareness:** Explicitly compare Ubuntu/Debian (`apt`, `ufw`, AppArmor, Netplan) with RHEL-family distributions (`dnf`, `firewalld`, SELinux, NetworkManager) wherever behavior or paths differ.
4. **Safety by default:** Highlight `sudo`/root privilege requirements and mark destructive operations (`rm`, `mkfs`, `dd`, `fdisk`, `parted`, `iptables`, `chmod -R`, `chown -R`, `systemctl disable`) with explicit hazard warnings and isolated-lab instructions.
5. **Original content & zero secrets:** Author explanations, visuals, and exercises independently without copying external courses or tutorials, and never commit keys, tokens, passwords, or private host data.

---

## Standard Module Structure

Module `README.md` files (`01` through `18`) follow a consistent progression (omitting or adapting subsections only where a guide like Rapid Revision, Interview Questions, or Cheat Sheet warrants it):

1. Learning Objectives & Prerequisites
2. Introduction & Mental Model
3. Core Concepts & Internal Working
4. Visual Explanation (embedded concept-specific SVG + Mermaid diagram where helpful)
5. Important Commands & Practical Demonstrations (syntax, flags, examples, labeled outputs, interpretation, privileges, distro differences, risks)
6. Cloud, DevOps & SRE Relevance
7. Production Scenarios, Troubleshooting & Hands-on Exercises
8. Interview Questions, Knowledge Check & Quick Revision
9. Official Technical References & Previous/Next Navigation

---

## Visual & Interactive Contributions

- Store module concept diagrams in `assets/diagrams/NN-visual.svg` (and supplemental graphics in `assets/illustrations/` or `assets/terminal/`) and embed them using relative paths (`../assets/diagrams/...`).
- Every SVG must define `viewBox`, `role="img"`, `aria-labelledby`, `<title>`, and `<desc>`, maintain accessible contrast, include zero remote dependencies or embedded scripts, and illustrate a concrete concept.
- Update [`VISUAL-INDEX.md`](VISUAL-INDEX.md) whenever adding or modifying visual assets.
- Interactive simulators and quizzes live in [`interactive/`](interactive/index.html) using semantic HTML5, keyboard-accessible controls, visible `:focus-visible` states, responsive CSS, and classic deferred `<script defer>` modules under `window.LinuxLab` so local `file://` opening works without CORS errors or build chains.
- **Browser simulation safety:** Never execute shell commands on the user's host from JavaScript; clearly label browser outputs as deterministic simulations.

---

## Pre-Submission Quality Checks

Run the repository validation checks before committing changes:

```bash
python scripts/validate_repo.py
node scripts/verify_interactive.mjs
bash scripts/validate_scripts.sh
```

Verify internal links, SVG XML validity, calculator/quiz unit tests, shell script syntax, keyboard navigation, and responsive rendering.
