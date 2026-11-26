# Lab 09: Defensive Bash Scripting

**Difficulty:** Intermediate | **Estimated Effort:** ~40–50 minutes *(estimate)* | **Related Module:** [Module 12 — Bash & Shell Scripting](../../12-Bash-and-Shell-Scripting/README.md)

---

## 1. Objective & Learning Outcomes
Write an idempotent, strict-mode Bash script (`set -Eeuo pipefail`) with CLI argument validation, safe quoting for spaces in paths, `mktemp` + `trap` cleanup, and static syntax validation (`bash -n` / `shellcheck`).

## 2. Prerequisites & Environment Assumptions
- Disposable Linux VM, WSL2, or container with GNU Bash (`bash --version`).

## 3. Concepts Covered
`#!/usr/bin/env bash`, `set -Eeuo pipefail`, `${VAR:-default}`, `"$@"`, `[[ ... ]]`, `mktemp -d`, `trap ... EXIT`, `bash -n`.

## 4. Step-by-Step Instructions
```bash
# 1. Create workspace and defensive script
$ mkdir -p ~/lab09-bash && cd ~/lab09-bash
$ cat <<'EOF' > check-health.sh
#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  printf 'Usage: %s <target-dir> [max-pct]\n' "$0" >&2
}

target="${1:-}"
max_pct="${2:-85}"

if [[ -z "$target" || ! -d "$target" ]]; then
  printf 'Error: valid directory required\n' >&2
  usage
  exit 2
fi

if ! [[ "$max_pct" =~ ^[0-9]+$ ]] || (( max_pct < 1 || max_pct > 100 )); then
  printf 'Error: max-pct must be 1..100\n' >&2
  exit 2
fi

tmp_dir="$(mktemp -d)"
trap 'rm -rf -- "$tmp_dir"' EXIT

df -P "$target" > "$tmp_dir/df.out"
used="$(awk 'NR==2 {gsub(/%/, "", $5); print $5}' "$tmp_dir/df.out")"
printf 'Path=%s Used=%s%% Threshold=%s%%\n' "$target" "$used" "$max_pct"

if (( used >= max_pct )); then
  printf 'ALERT: disk threshold exceeded\n' >&2
  exit 1
fi
EOF
$ chmod 750 check-health.sh

# 2. Static validation without executing
$ bash -n check-health.sh
$ command -v shellcheck >/dev/null && shellcheck check-health.sh || echo "shellcheck optional (not installed)"

# 3. Functional test cases (valid, space-containing path, invalid args, threshold alert)
$ mkdir -p "dir with spaces"
$ ./check-health.sh "$PWD/dir with spaces" 99; echo "Valid exit: $?"
$ ./check-health.sh /nonexistent 99 || echo "Invalid path exit: $?"
$ ./check-health.sh "$PWD" 1 || echo "Threshold alert exit: $?"
```

## 5. Expected Results & Verification
> **Illustrative example output:**
- `bash -n check-health.sh` exits `0`.
- Valid run with space in directory name succeeds (`Valid exit: 0`) and cleans up `$tmp_dir` automatically.
- Invalid directory exits `2` on `stderr`; low threshold `1%` exits `1`.

## 6. Common Errors & Diagnosis
- **`\r: command not found`:** Windows CRLF line endings slipped into the script; strip `\r` with `tr -d '\r'` or save with LF endings.

## 7. Safety Warnings & Cleanup
> **Warning:** Never pass unquoted `$DIR/*` into `rm -rf` inside scripts. Always quote `"$tmp_dir"` and guard against empty strings.
```bash
$ cd ~ && rm -rf ~/lab09-bash
```

## 8. Further Challenges & Interview Relevance
- Challenge: Test `false | true; echo $?` with and without `set -o pipefail` in a shell.
- Interview link: Covers `set -Eeuo pipefail`, `"$@"` vs `"$*"`, and idempotent CI scripts.
