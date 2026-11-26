# Quality Assurance Report

**Validation Date:** 2026-11-27 (Local Time: ~00:55–01:00 UTC+05:30)  
**Target Workspace:** `C:\Users\daksh\Downloads\Linux for Cloud and DevOps\linux-for-cloud-devops`  
**Environment:** Windows host sandbox with `Python 3.12.10` and `Node.js v24.18.0`

---

## 1. Automated Validation Summary

| Check | Command | Outcome | Exit Code | Notes |
|---|---|---|---|---|
| **Repository structure, links, SVGs, HTML & publication audit** | `python scripts/validate_repo.py` | **PASSED** | `0` | Verified 18 module READMEs, 15 lab READMEs, 23 SVGs (`viewBox`, `<title>`, `<desc>`, zero external refs), Markdown relative links (exact case), HTML tag balance/ARIA/DOM IDs, LF line endings on `validate_scripts.sh`, and zero prohibited/secret strings across 81 text files. |
| **Interactive JS syntax & deterministic unit tests** | `node scripts/verify_interactive.mjs` | **PASSED** | `0` | Verified syntax via `vm.Script` on all 7 JS files + unit tests on permission math (`754` → `rwxr-xr--`, special bits `S/T`, `umask`, DAC/ACL mask), CIDR math, cron field validation, path resolver, `localStorage` persistence/reset/blocked-storage fallback, and 16-question quiz grading. |
| **Shell script runtime validation (`bash -n` / `shellcheck`)** | `bash scripts/validate_scripts.sh` | **Not run** | Blocked | Blocked inside Windows sandbox: `wsl -l -v` exited with `Wsl/E_ACCESSDENIED` and Git `bash.exe` failed with `NtCreateDirectoryObject ... 0xC0000022`. LF endings and `#!/usr/bin/env bash` shebang verified via `validate_repo.py`. |
| **Live Browser UI & Console Verification** | `browser` subagent (`mcp_chrome_devtools_list_pages`) | **Not browser-verified** | Blocked | Google Chrome DevTools remote debugging port unavailable (`ENOENT: DevToolsActivePort` at `C:\Users\daksh\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`). |
| **Clean Distribution Archive Packaging** | `python scripts/package_repo.py` | **PASSED** | `0` | Built and verified `..\linux-for-cloud-devops-complete.zip` (`zipfile.testzip()` passed) excluding `.git`, `node_modules`, `.venv`, `__pycache__`, and `.env` secrets. |

---

## 2. Detailed Verification Scope & Evidence Basis

### 2.1 Structure, Cross-Links & Assets
- **18 Modules (`01`–`18`):** Every directory contains a full guide embedding its module-specific SVG diagram (`assets/diagrams/01-visual.svg`–`18-visual.svg`), linking to `../interactive/index.html`, linking to relevant labs (`../labs/...`), and providing Previous/Next navigation.
- **Module 17 & 18 Specifics:** Module 17 contains 21 structured Q&A entries across 17 domains plus 4 full SRE production scenarios with zero unanswered placeholders; Module 18 is organized into 13 navigable sections with privilege tags and explicit destructive-command safeguards.
- **23 Original SVGs:** 18 diagrams (`assets/diagrams/`), 2 illustrations (`assets/illustrations/`), and 3 annotated illustrative terminal breakdowns (`assets/terminal/`) all parse cleanly via `xml.etree.ElementTree`, define `viewBox`, `role="img"`, `aria-labelledby`, `<title>`, and `<desc>`, and pass geometric bounding checks.
- **15 Hands-On Labs (`00`–`14`):** All labs resolve from `LABS-INDEX.md` and `MODULE-MAP.md`, document disposable local setups (WSL2/VM/Docker), label sample outputs as illustrative, and carry explicit safety warnings and cleanup commands.

### 2.2 Interactive Platform Logic (Verified via Node.js Unit Tests)
- `interactive/components/permissions.js`: Verified `754` → `rwxr-xr--` (`-rwxr-xr--`), `0000` → `----------`, `7777` → `drwsrwsrwt`, `4644` → `-rwSr--r--`, `2770` → `drwxrws---`, `1644` → `drw-r--r-T`, `umask` (`0022`/`0027`/`0077`), and DAC/ACL mask evaluation.
- `interactive/simulations/ops-simulators.js`: Verified CIDR (`10.0.1.42/26` → net `10.0.1.0`, bcast `10.0.1.63`, std `62`, AWS VPC `59`) and cron parser (`*/5 * * * *`, DoM+DoW OR warning, out-of-range rejection).
- `interactive/js/progress.js` & `interactive/quizzes/quizzes.js`: Verified state persistence, reset, blocked-storage graceful fallback, and 16/16 quiz grading.

### 2.3 Honest Limitations & Skipped Checks
1. **Linux command outputs are illustrative:** Because WSL2 and Git Bash could not execute inside this Windows sandbox, commands shown in Modules `01`–`18` and Labs `00`–`14` were **not** live-executed on a Linux kernel during this run; all sample outputs are explicitly marked as **illustrative examples**.
2. **Shell runtime (`bash -n` / `shellcheck`) is Not run:** Recommend running `bash scripts/validate_scripts.sh` in Ubuntu/WSL2 outside the sandbox before publishing.
3. **Live Chrome rendering is Not browser-verified:** Recommend opening `interactive/index.html` in a local browser (or enabling `chrome://inspect/#remote-debugging`) to visually inspect rendered CSS layout and live clicks.
