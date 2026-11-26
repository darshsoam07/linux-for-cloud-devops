# Module 04: Linux Commands and Text Processing

**Difficulty:** Beginner | **Estimated Study Time:** ~75–90 minutes *(estimate)* | **Interactive:** [Command Lookup & Pipeline Lab](../interactive/index.html#fundamentals) | **Linked Lab:** [Lab 01 — Linux Command Basics](../labs/01-Linux-Command-Basics/README.md)

---

## Learning Objectives

By the end of this module, you will be able to:

1. Manage files and directories safely (`mkdir -p`, `cp`, `mv`, `rm`, `rmdir`) with pre-execution path checks.
2. Inspect large logs safely using `less`, `head`, `tail -f`, `grep`, and `find`.
3. Extract, sort, deduplicate, count, and transform structured text using `cut`, `sort`, `uniq`, `wc`, `awk`, and `sed`.
4. Route standard input (`0`), standard output (`1`), and standard error (`2`) reliably through redirections and Unix pipes.
5. Distinguish shell pathname globbing (`*`, `?`, `[abc]`) from regular expressions (`grep -E`).

## Prerequisites

- [Module 01: Linux Fundamentals](../01-Linux-Fundamentals/README.md) and [Module 03: Filesystem & FHS](../03-Linux-Filesystem-and-FHS/README.md).

---

## 1. Introduction & Mental Model

Unix tools follow one design discipline: **do one job cleanly on text streams so small commands compose into powerful pipelines.** Instead of opening multi-gigabyte production logs inside a GUI editor, an SRE chains `grep` → `awk` → `sort` → `uniq -c` to isolate top failing IPs or error types in seconds.

Every running Linux command normally opens three numbered **file descriptors**:
- **`0` (`stdin`):** Standard input.
- **`1` (`stdout`):** Normal output data.
- **`2` (`stderr`):** Errors and diagnostics.

---

## 2. Core Concepts

- **File Inspection vs Modification:** Never run `cat huge.log` on a massive server log over SSH — use `less`, `head`, `tail -n`, or `grep` to avoid flooding terminal buffers.
- **`find` vs `grep`:** `find` locates **filesystem entries** by path, name, size, type, or modification time; `grep` searches **text lines inside files or streams**.
- **Text Transformation Trio:**
  - `cut`: Fast fixed-delimiter column extraction (`cut -d: -f1`). Fails when columns have variable spaces.
  - `awk`: Pattern-action language splitting whitespace automatically (`$1`, `$NF`) with arithmetic and filtering.
  - `sed`: Non-interactive stream editor (`s/old/new/g`) for line substitution and deletion.
- **`sort | uniq -c`:** `uniq` only collapses **adjacent** duplicate lines — always run `sort` first when counting frequencies.
- **Globbing vs Regex:** Shell globs (`*.log`, `app-?.txt`) match filenames *before* a command runs; regex (`ERROR|FATAL`, `^2026-`) matches text patterns *inside* tools like `grep -E` and `awk`.

---

## 3. Internal Working / Execution Model

1. **Redirections Set Up Before Execution:** When you type `grep err app.log > app.log`, the shell opens and **truncates** `app.log` to 0 bytes *before* starting `grep` — wiping your own input file! Always write to a distinct temp file or pipe to `tee`.
2. **Pipes (`|`):** Connect the `stdout` (`FD 1`) of the left command to the `stdin` (`FD 0`) of the right command using an in-kernel pipe buffer. Both processes run concurrently; `stderr` (`FD 2`) continues straight to the terminal unless redirected via `2>&1` *before* `|`.
3. **Destructive Safety (`rm -r`, `find -delete`):** Run `find ... -print` (or `ls`) first to inspect exact matches before ever attaching `-delete` or `rm -rf`.

---

## 4. Visual Explanation

![Shell parsing, command lookup order, stdin stdout stderr streams, and pipelines](../assets/diagrams/04-visual.svg)

*Figure: How the shell parses quotes/globs, resolves commands, separates file descriptors 0/1/2, and feeds pipelines.*

```mermaid
flowchart LR
    IN["app.log (FD 0 stdin)"] --> GR["grep -E 'ERROR|CRIT'"]
    GR -->|"FD 1 stdout via pipe |"| AWK["awk '{print $4}'"]
    AWK --> SORT["sort | uniq -c"]
    SORT -->|"> summary.txt"| OUT["summary.txt"]
    GR -.->|"FD 2 stderr"| ERR["2> errors.log"]
```

---

## 5. Important Commands & Syntax

| Command | Purpose | Key Options & Safe Pattern | Privileges | Failure / Risk Notes |
|---|---|---|---|---|
| `mkdir`, `cp`, `mv`, `rm` | File/dir management | `mkdir -p a/b`, `cp -a src dst`, `mv old new` | Dir write perm | **HIGH RISK (`rm -rf`):** Never run `rm -rf $VAR/*` unquoted; verify path first |
| `less`, `head`, `tail` | View files & live logs | `less +G file`, `head -n 20`, `tail -n 50 -f log` | Read perm | `tail -F` follows across log rotation better than `tail -f` |
| `find` | Search directory trees | `find /var/log -type f -name '*.log' -mtime -7` | Read/exec on dirs | **Risk:** `-delete` is immediate; preview with `-print` first |
| `grep` | Search text lines | `grep -rnE 'WARN\|ERR' dir/` (`-i` ignore case, `-v` invert) | Read perm | Quote patterns with single quotes `'...'` so shell won't expand |
| `cut`, `sort`, `uniq`, `wc` | Column & frequency counts | `sort \| uniq -c \| sort -rn`, `wc -l` | Normal user | `uniq` misses non-adjacent duplicates if unsorted |
| `awk`, `sed` | Field extraction & stream edit | `awk -F: '{print $1}' /etc/passwd`, `sed -n '1,20p' f` | Normal user | **Risk (`sed -i`):** Modifies files in place; test without `-i` first or use `-i.bak` |

---

## 6. Practical Demonstrations & Output Interpretation

> **Note:** Outputs below are **illustrative examples** matching standard GNU coreutils, `grep`, `awk`, and `sed` output formats.

```bash
# 1. Inspect top failing client IPs from a web access log (Normal user)
$ awk '$9 >= 500 {print $1}' access.log | sort | uniq -c | sort -rn | head -n 5
# Illustrative example output:
#      42 203.0.113.10
#      11 198.51.100.24

# 2. Separate stdout and stderr when scanning mixed-permission dirs (Normal user)
$ find /etc -maxdepth 2 -name '*.conf' > conf_list.txt 2> find_errors.log

# 3. Preview stream edits safely BEFORE modifying a file (Normal user)
$ sed 's/DEBUG/INFO/g' app.conf | diff -u app.conf -
```

**Interpretation:**
- `awk '$9 >= 500 {print $1}'` filters HTTP 5xx status lines (`$9`) and prints column 1 (`$1` IP) in a single pass, avoiding multiple `grep`/`cut` forks.
- Redirecting `2> find_errors.log` keeps `Permission denied` noise out of `conf_list.txt` while preserving errors for review.
- Piping `sed` into `diff -u app.conf -` lets you inspect exact diffs before overwriting any config.

---

## 7. Distribution Differences

- **GNU vs BusyBox/BSD (`macOS` / `Alpine`):** GNU `sed -i 's/a/b/' file` takes no backup argument, whereas BSD/macOS `sed -i ''` requires an empty extension. GNU `find` supports `-printf` and `-maxdepth`; minimal BusyBox `find` in Alpine omits several GNU extensions.
- **Line Endings (`CRLF` vs `LF`):** Files created on Windows (`\r\n`) break Linux shell parsing (`$'\r': command not found`) and `grep`/`awk` exact matches. Strip `\r` cleanly with `tr -d '\r'` or `dos2unix`.

---

## 8. Cloud, DevOps & SRE Relevance

- **CI/CD Output & Error Capture:** Redirecting `> build.log 2>&1` captures both stdout and stderr in pipeline logs, while preserving exit codes requires `set -o pipefail` (Module 12).
- **Large Log Triage Under Disk Pressure:** Never edit or copy a 10 GB log file when `/` is near 100%. Stream filtered slices with `grep`, `awk`, or `tail -n 5000` directly to stdout or a separate volume.
- **Structured Log Parsing:** Combine `grep` pre-filtering with `jq` (for JSON logs) or `awk` (for key-value / Nginx logs) when investigating incident spikes.

---

## 9. Production Scenarios & Troubleshooting

**Scenario:** An engineer tries to clean spaces or old lines in `prod.conf` with `grep -v '^#' prod.conf > prod.conf`, leaving `prod.conf` completely empty (`0` bytes)!

1. **Root Cause:** The shell processed `> prod.conf` first, truncating `prod.conf` to zero bytes before `grep` even opened it.
2. **Safe Recovery & Pattern:** Restore from backup/config management (Git/Ansible). Next time, write to a new temporary file (`grep -v '^#' prod.conf > prod.conf.tmp && mv prod.conf.tmp prod.conf`) after verifying the diff.

---

## 10. Hands-on Exercises

Complete the text-processing drills in [Lab 01 — Linux Command Basics](../labs/01-Linux-Command-Basics/README.md):
1. Generate a sample log file containing `INFO`, `WARN`, and `ERROR` lines with IP addresses.
2. Write one pipeline to count errors per IP sorted descending.
3. Practice `2>` vs `> out.log 2>&1` using a command that succeeds on some paths and fails on a nonexistent path.

---

## 11. Interview Questions (With Answers)

1. **Why do we run `sort` before `uniq -c`?**
   - *Answer:* `uniq` compares only consecutive lines. Without `sort`, identical lines separated by other entries are counted separately instead of aggregated.
   - *Follow-up:* How can you count line frequencies in a single command without sorting first? *(`awk '{count[$0]++} END {for (k in count) print count[k], k}' file`.)*

2. **What is the difference between `command > log 2>&1` and `command 2>&1 > log`?**
   - *Answer:* Redirections are evaluated **left-to-right**. `> log 2>&1` points FD 1 to `log`, then points FD 2 to wherever FD 1 points (`log`). `2>&1 > log` points FD 2 to the terminal (current FD 1), then redirects FD 1 alone to `log` — sending stderr to the screen!

3. **When do you choose `awk` instead of `cut`?**
   - *Answer:* `cut` uses single-character delimiters (e.g., `:` in `/etc/passwd`) and breaks on multi-space padding (like `ls -l` or `ps aux`). `awk` splits fields on runs of whitespace by default and supports filtering conditions.

---

## 12. Knowledge Check

1. **Which command safely previews matching files before deleting temporary `.tmp` artifacts?**
   - A) `find . -name '*.tmp' -delete`  B) `find . -type f -name '*.tmp' -print`  C) `rm -rf *.tmp`  D) `grep -r '*.tmp' .`
   - **Answer: B.** Previewing exact paths with `-print` prevents accidental deletion from typos or unexpected matches.

2. **Which symbol passes the `stdout` of one command to the `stdin` of the next?**
   - A) `>`  B) `>>`  C) `|`  D) `2>`
   - **Answer: C.** `|` creates a pipeline between `stdout` (FD 1) and `stdin` (FD 0).

---

## 13. Quick Revision

- **FD 0** = stdin, **FD 1** = stdout, **FD 2** = stderr; `> file 2>&1` merges stderr into stdout.
- **Never** redirect output back onto the same input file (`cmd f > f` truncates `f` first).
- **`find`** locates files; **`grep`** searches contents; **`awk`** extracts/aggregates fields; **`sed`** edits streams.
- Always preview destructive `rm -r` or `find -delete` targets first.

---

## 14. Official Technical References

- GNU Coreutils Manual (`ls`, `cp`, `mv`, `rm`, `sort`, `uniq`, `cut`, `wc`): https://www.gnu.org/software/coreutils/manual/
- GNU Findutils, Grep, Sed & Gawk Manuals: https://www.gnu.org/software/
- Bash Redirections & Pipelines: https://www.gnu.org/software/bash/manual/

---

## 15. Navigation

| Previous | Overview | Interactive | Linked Lab | Next |
|---|---|---|---|---|
| [← Module 03: Filesystem & FHS](../03-Linux-Filesystem-and-FHS/README.md) | [Module Map](../MODULE-MAP.md) | [Command & Pipeline Explorer](../interactive/index.html#fundamentals) | [Lab 01](../labs/01-Linux-Command-Basics/README.md) | [Module 05: Rapid Revision →](../05-Linux-Basics-Rapid-Revision/README.md) |
