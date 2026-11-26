import os
import sys
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PARENT = os.path.dirname(ROOT)
BASE_NAME = "linux-for-cloud-devops-complete"

EXCLUDE_DIRS = {".git", "node_modules", ".venv", "__pycache__", ".pytest_cache", ".mypy_cache"}
EXCLUDE_EXTS = {".pyc", ".pyo", ".tmp"}
EXCLUDE_FILES = {".env", ".DS_Store", "Thumbs.db"}


def pick_output_zip():
    candidate = os.path.join(PARENT, f"{BASE_NAME}.zip")
    if not os.path.exists(candidate):
        return candidate
    idx = 2
    while True:
        alt = os.path.join(PARENT, f"{BASE_NAME}-v{idx}.zip")
        if not os.path.exists(alt):
            return alt
        idx += 1


def main():
    out_zip = pick_output_zip()
    included = []
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for dp, dn, fn in os.walk(ROOT):
            dn[:] = sorted(d for d in dn if d not in EXCLUDE_DIRS)
            for f in sorted(fn):
                if f in EXCLUDE_FILES or os.path.splitext(f)[1].lower() in EXCLUDE_EXTS:
                    continue
                if f.startswith(".env."):
                    continue
                full = os.path.join(dp, f)
                rel = os.path.relpath(full, ROOT).replace("\\", "/")
                arc = f"linux-for-cloud-devops/{rel}"
                zf.write(full, arc)
                included.append(arc)

    # Verify archive opens and matches manifest
    with zipfile.ZipFile(out_zip, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            print(f"ERROR: Corrupted ZIP entry: {bad}", file=sys.stderr)
            sys.exit(1)
        names = zf.namelist()
        assert len(names) == len(included), "Entry count mismatch"

    size_bytes = os.path.getsize(out_zip)
    print(f"CREATED: {out_zip}")
    print(f"ENTRIES: {len(included)}")
    print(f"SIZE_BYTES: {size_bytes}")


if __name__ == "__main__":
    main()
