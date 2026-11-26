# Module 12: Bash and Shell Scripting

**Difficulty:** Intermediate | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [Bash Quoting & Exit-Code Lab](../interactive/index.html#bash) | **Linked Lab:** [Lab 09 — Bash Scripting](../labs/09-Bash-Scripting/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Structure portable, defensive Bash scripts using `#!/usr/bin/env bash` and `set -Eeuo pipefail`.
2. Quote variables and arrays properly (`"$var"`, `"${arr[@]}"`) to prevent word splitting and globbing bugs.
3. Validate positional arguments (`$0`, `$1`, `$#`, `"$@"`), inspect `$?` and `PIPESTATUS`, and emit errors to `stderr` (`>&2`).
4. Write clean conditionals (`[[ ... ]]`), safe loops, functions, and `mktemp` + `trap` cleanup handlers.
5. Verify scripts statically (`bash -n`, `shellcheck`) and avoid common CI/CD shell failures and secret leaks.

## Prerequisites

- [Module 04: Commands & Text Processing](../04-Linux-Commands-and-Text-Processing/README.md), [Module 06](../06-File-Permissions-and-ACL/README.md), and [Module 08](../08-Process-Management/README.md).

---

## 1. Introduction & Mental Model

Most production shell failures happen not because a script is complicated, but because **shells expand strings and ignore intermediate failures by default**. An unquoted empty `$DIR` turns `rm -rf $DIR/*` into `rm -rf /*`. A pipeline `curl ... | grep ...` hides a failed download unless `pipefail` is enabled. Defensive Bash scripting eliminates those silent hazards up front.

---

## 2. Core Concepts

- **Shebang (`#!/usr/bin/env bash`):** Tells the kernel which interpreter executes the file when run directly (`./script.sh` with `+x` permission). Using `/usr/bin/env bash` finds `bash` cleanly via `$PATH` across Linux/macOS/Nix environments (note `/bin/sh` on Ubuntu is `dash`, which lacks Bash `[[ ... ]]` and arrays!).
- **Strict Mode (`set -Eeuo pipefail`):**
  - `-e` (`errexit`): Exit on unhandled non-zero command status (careful: ignored inside `if`, `while`, `&&`/`||` conditions).
  - `-E` (`errtrace`): Inherit `ERR` traps inside functions and subshells.
  - `-u` (`nounset`): Fail immediately on unset variable expansion (pair with `${VAR:-default}` or `${1:?error}`).
  - `-o pipefail`: Return the rightmost non-zero exit status in a pipeline instead of only the last command's status.
- **Quoting Rules:**
  - Single quotes `'...'`: **Literal** — no variable or command expansion happens inside.
  - Double quotes `"..."`: Expands `$VAR`, `$(cmd)`, `$((...))`, while **suppressing word splitting and pathname globbing**.
  - Unquoted `$VAR`: Splits on `$IFS` whitespace and expands `*`/`?` globs — bug-prone on paths with spaces!
- **Positional Parameters:** `$0` (script name), `$1..$N` (arguments), `$#` (count), `"$@"` (all args preserved individually; `"$*"` joins into one string), `$?` (last exit code: `0` success, `1–255` failure).

---

## 3. Internal Working / Execution Model

According to the GNU Bash Reference Manual, after tokenizing and quoting, Bash evaluates expansions in order: **Brace (`{a,b}`) → Tilde (`~`) → Parameter (`$var`) & Command (`$(...)`) & Arithmetic (`$((...))`) → Word Splitting (only unquoted results) → Filename Globbing (`*`) → Quote Removal**.

Because `trap 'cleanup' EXIT` runs whenever the shell exits (normal return, `set -e` abort, or `SIGTERM`), pairing `mktemp -d` with `trap ... EXIT` guarantees temp files are cleaned up without leaving stale artifacts.

---

## 4. Visual Explanation

![Bash script execution pipeline, quoting, expansion order, exit codes, and trap cleanup](../assets/diagrams/12-visual.svg)

*Figure: Defensive Bash flow from shebang and `set -Eeuo pipefail` through quoting, exit status, `trap` cleanup, and anti-patterns.*

```mermaid
flowchart TD
    S["#!/usr/bin/env bash + set -Eeuo pipefail"] --> VAL["Validate args & deps (${1:?Usage}, command -v)"]
    VAL --> TMP["Create temp workspace: tmp=$(mktemp -d) + trap cleanup EXIT"]
    TMP --> RUN["Run quoted commands (\"$path\") & check $? / PIPESTATUS"]
    RUN -->|Success 0| OK["Log to stdout & exit 0"]
    RUN -->|Error !=0| ERR["Emit context to stderr >&2 & exit non-zero"]
    OK --> CLEAN["trap runs cleanup"]
    ERR --> CLEAN
```

---

## 5. Important Commands & Syntax

| Construct / Tool | Purpose | Safe Pattern | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `set -Eeuo pipefail` | Strict error handling | Top of script after shebang | User script | Test error paths; `((i++))` when `i=0` returns exit 1 under `set -e` (use `((++i))` or `i=$((i+1))`) |
| `${VAR:-default}` / `${1:?msg}` | Safe defaults & required args | `env="${1:?Missing env arg}"` | User script | Prevents empty variables from propagating into destructive commands |
| `[[ ... ]]` | Extended Bash conditional | `[[ -f "$file" && -r "$file" ]]` | Bash builtin | Safer than `[ ... ]` (no word splitting on `"$var"`); requires `bash`, not `dash` `/bin/sh` |
| `mktemp` + `trap` | Safe temporary files & cleanup | `tmp=$(mktemp -d); trap 'rm -rf -- "$tmp"' EXIT` | User script | **Risk:** Never hardcode `/tmp/myfixedfile` (symlink race attacks / collisions) |
| `bash -n` / `shellcheck` | Syntax & static lint checks | `bash -n script.sh && shellcheck script.sh` | Normal user | `bash -n` checks syntax only without executing commands |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Script below demonstrates verified defensive Bash patterns. Because Linux `bash` cannot run inside this Windows sandbox, sample runs are marked **illustrative**.

```bash
#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  printf 'Usage: %s <directory> [threshold_pct]\n' "$0" >&2
}

target_dir="${1:-}"
threshold="${2:-85}"

if [[ -z "$target_dir" || ! -d "$target_dir" ]]; then
  printf 'Error: valid directory required\n' >&2
  usage
  exit 2
fi

if ! [[ "$threshold" =~ ^[0-9]+$ ]] || (( threshold < 1 || threshold > 100 )); then
  printf 'Error: threshold must be 1..100 (got: %s)\n' "$threshold" >&2
  exit 2
fi

used_pct=$(df -P "$target_dir" | awk 'NR==2 {gsub(/%/, "", $5); print $5}')
printf 'Filesystem for %s is at %s%% (threshold: %s%%)\n' "$target_dir" "$used_pct" "$threshold"

if (( used_pct >= threshold )); then
  printf 'ALERT: usage %s%% >= %s%%\n' "$used_pct" "$threshold" >&2
  exit 1
fi
```

**Interpretation:**
- `df -P` forces POSIX single-line output per mount so `awk 'NR==2 ...'` will never fail if a long device/LVM name wraps across two lines!
- Errors go to `>&2` (`stderr`) with distinct exit codes (`2` for invalid CLI usage, `1` for threshold breach, `0` for healthy).

---

## 7. Distribution Differences

- **`/bin/sh` Symlink:** On Ubuntu/Debian, `/bin/sh` points to **`dash`** (strict POSIX shell; fast at boot, rejects `[[ ... ]]`, `declare -a`, `pipefail`). On RHEL/Rocky, `/bin/sh` points to **`bash`**. Always write `#!/usr/bin/env bash` if you use Bash features — never label a Bash script `#!/bin/sh`!
- **Alpine Containers:** Minimal Alpine images install BusyBox `ash`, not GNU `bash`, unless `apk add --no-cache bash` is installed. Write CI/container scripts in strict POSIX `sh` if targeting Alpine.

---

## 8. Cloud, DevOps & SRE Relevance

- **CI/CD Reliability:** Default multi-line `run:` blocks in GitHub Actions / GitLab CI fail only if the *final* command fails unless `bash -euo pipefail` is active. Enable `set -Eeuo pipefail` explicitly in pipeline scripts.
- **Secret Hygiene in Logs:** Never pass tokens as CLI flags (`curl -H ...` is okay via stdin/env config, whereas `--password=secret` shows in `ps aux`), and disable `set -x` around sections handling secret environment variables so CI logs don't echo credentials.
- **Idempotency:** Write automation scripts so running them twice produces the same clean state (`mkdir -p`, `ln -sfn`, check-before-create) without throwing spurious errors or duplicating lines.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** A CI cleanup script runs `rm -rf $BUILD_DIR/dist` and accidentally wipes system directories in a test container when `BUILD_DIR` wasn't exported.

1. **Root Cause:** Without `set -u` and double quotes, `$BUILD_DIR/dist` expanded to `/dist` (or worse, `$BUILD_DIR/*` expands to `/*`).
2. **Fix:** Add `set -Eeuo pipefail`, enforce non-empty directory validation (`: "${BUILD_DIR:?BUILD_DIR must be set}"` + `[[ "$BUILD_DIR" != "/" ]]`), and quote `"$BUILD_DIR/dist"`.

---

## 10. Hands-on Exercises

Complete [Lab 09 — Bash Scripting](../labs/09-Bash-Scripting/README.md):
1. Write a threshold-checking health script with `set -Eeuo pipefail`, argument validation, `mktemp -d`, and `trap` cleanup.
2. Validate it with `bash -n` (and `shellcheck` if installed), then test both valid arguments (`exit 0`) and invalid arguments (`exit 2`).
3. Verify `set -o pipefail` by running `false | true` with and without `pipefail`.

---

## 11. Interview Questions (With Answers)

1. **What does `set -Eeuo pipefail` do, and what is one caveat of `-e`?**
   - *Answer:* `-e` exits on unhandled non-zero exit codes, `-E` propagates `ERR` traps to functions/subshells, `-u` errors on unset variables, and `-o pipefail` makes pipelines fail if *any* stage fails instead of only the last command. Caveat: `-e` does not abort inside `if`, `while`, or `&&`/`||` conditions, and arithmetic like `((count++))` when `count=0` returns exit status `1`.

2. **What is the difference between `"$@"` and `"$*"`?**
   - *Answer:* `"$@"` expands each positional parameter as a separate quoted word (preserving spaces inside filenames like `"my report.log"`). `"$*"` collapses all parameters into one single string separated by the first character of `$IFS`.

3. **Why use `#!/usr/bin/env bash` instead of `#!/bin/sh`?**
   - *Answer:* `#!/bin/sh` invokes `dash` on Debian/Ubuntu, failing on Bash extensions (`[[`, arrays, `pipefail`). `#!/usr/bin/env bash` locates `bash` dynamically in `$PATH`.

---

## 12. Knowledge Check

1. **In a script with `set -o pipefail`, what is the exit status of `grep nomatch file.txt | wc -l` if `grep` exits `1` and `wc` exits `0`?**
   - A) `0`  B) `1`  C) `2`  D) `127`
   - **Answer: B.** `pipefail` returns the rightmost non-zero status (`1` from `grep`).

2. **Which expansion prevents word splitting on `$filename` when `filename="prod log.txt"`?**
   - A) `'$filename'`  B) `"$filename"`  C) `$filename`  D) `\$filename`
   - **Answer: B.** Double quotes expand the variable while suppressing word splitting and globbing.

---

## 13. Quick Revision

- `#!/usr/bin/env bash` + `set -Eeuo pipefail`.
- Quote `"$vars"` and `"${arr[@]}"`; validate `${1:?msg}`; put errors on `>&2`.
- Use `mktemp` + `trap cleanup EXIT`; verify with `bash -n` and `shellcheck`.
- Never put Bash syntax in `#!/bin/sh` scripts.

---

## 14. Official Technical References

- GNU Bash Reference Manual (Shell Expansions, Quoting, `set` Builtin, Pipelines): https://www.gnu.org/software/bash/manual/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 11: Services & Logs](../11-Services-Logs-and-System-Administration/README.md) | [Module Map](../MODULE-MAP.md) | [Bash Quoting & Exit Lab](../interactive/index.html#bash) | [Lab 09](../labs/09-Bash-Scripting/README.md) | [Module 13: Cron & Automation →](../13-Cron-and-Automation/README.md) |
