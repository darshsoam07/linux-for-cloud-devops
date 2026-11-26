#!/usr/bin/env bash
set -Eeuo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd -- "$script_dir/.." && pwd)"

echo "Validating shell scripts under: $repo_root"
sh_files=()
while IFS= read -r -d '' f; do
  sh_files+=("$f")
done < <(find "$repo_root" -type f -name '*.sh' -not -path '*/.git/*' -not -path '*/node_modules/*' -print0)

if [[ "${#sh_files[@]}" -eq 0 ]]; then
  echo "ERROR: No shell scripts found." >&2
  exit 1
fi

has_shellcheck=0
if command -v shellcheck >/dev/null 2>&1; then
  has_shellcheck=1
else
  echo "NOTE: shellcheck is not installed; skipping shellcheck static lint."
fi

for f in "${sh_files[@]}"; do
  echo "Checking syntax (bash -n): $f"
  bash -n "$f"
  if [[ "$has_shellcheck" -eq 1 ]]; then
    echo "Running shellcheck: $f"
    shellcheck "$f"
  fi
done

echo "All ${#sh_files[@]} shell script(s) passed bash -n."
