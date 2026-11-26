import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

REQUIRED_MODULES = [
    "01-Linux-Fundamentals",
    "02-Linux-Architecture-and-Boot-Process",
    "03-Linux-Filesystem-and-FHS",
    "04-Linux-Commands-and-Text-Processing",
    "05-Linux-Basics-Rapid-Revision",
    "06-File-Permissions-and-ACL",
    "07-Linux-Users-and-Groups",
    "08-Process-Management",
    "09-Memory-CPU-and-Performance",
    "10-Linux-Networking-and-DNS",
    "11-Services-Logs-and-System-Administration",
    "12-Bash-and-Shell-Scripting",
    "13-Cron-and-Automation",
    "14-Linux-Security",
    "15-Linux-and-Docker-Containers",
    "16-Linux-Troubleshooting",
    "17-Linux-Interview-Questions",
    "18-Linux-Command-Cheat-Sheet",
]

REQUIRED_LABS = [
    "00-Environment-Setup",
    "01-Linux-Command-Basics",
    "02-Filesystem",
    "03-Permissions",
    "04-Users-and-Groups",
    "05-Process-Management",
    "06-System-Monitoring",
    "07-Networking",
    "08-Systemd-and-Logs",
    "09-Bash-Scripting",
    "10-Cron-Automation",
    "11-Linux-Security",
    "12-Docker-Linux-Fundamentals",
    "13-Production-Troubleshooting",
    "14-Capstone",
]

REQUIRED_ROOT_FILES = [
    "README.md",
    "CONTRIBUTING.md",
    "MODULE-MAP.md",
    "VISUAL-LEARNING.md",
    "VISUAL-INDEX.md",
    "LABS-INDEX.md",
    "ARCHITECTURE.md",
    "PRE_IMPLEMENTATION_AUDIT.md",
    "IMPLEMENTATION-LOG.md",
    "QUALITY-REPORT.md",
    "FINAL-IMPLEMENTATION-REPORT.md",
]

PROHIBITED_FILES = [
    "SOURCE-MAP.md",
    "SOURCE-COVERAGE-STATUS.md",
    "ASSET-CREDITS.md",
    "visual-lab",
]

PROHIBITED_STRINGS = [
    "jadeja-rajpal",
    "zidd4.0",
    "veeramalla",
    "ultimate-linux-guide",
    "mithun technologies",
    "tws - linux short notes",
    "linux cheat sheet & real interview questions",
    "source-map.md",
    "source-coverage-status.md",
    "asset-credits.md",
    "ak" + "ia",  # AWS key prefix check (split so self-script doesn't false match)
    "sk-ant-",
    "begin rsa private key",
    "begin openssh private key",
]


def check_exact_case_exists(base_dir, rel_target):
    cur = os.path.normpath(os.path.join(base_dir, rel_target))
    if not os.path.exists(cur):
        return False
    # Verify exact case along relative path segments inside ROOT
    rel_from_root = os.path.relpath(cur, ROOT)
    if rel_from_root.startswith(".."):
        return os.path.exists(cur)
    probe = ROOT
    for part in rel_from_root.split(os.sep):
        if part in ("", "."):
            continue
        entries = os.listdir(probe)
        if part not in entries:
            return False
        probe = os.path.join(probe, part)
    return True


def main():
    errors = []
    warnings = []
    strict_final = "--pre-final" not in sys.argv

    # 1. Root files & prohibited artifacts
    for rf in REQUIRED_ROOT_FILES:
        if rf == "FINAL-IMPLEMENTATION-REPORT.md" and not strict_final:
            continue
        p = os.path.join(ROOT, rf)
        if not os.path.isfile(p) or os.path.getsize(p) < 100:
            errors.append(f"Missing or trivial root doc: {rf}")

    for pf in PROHIBITED_FILES:
        if os.path.exists(os.path.join(ROOT, pf)):
            errors.append(f"Prohibited obsolete file/dir present: {pf}")

    # 2. Modules
    for mod in REQUIRED_MODULES:
        p = os.path.join(ROOT, mod, "README.md")
        if not os.path.isfile(p):
            errors.append(f"Missing module README: {mod}/README.md")
            continue
        txt = open(p, encoding="utf-8").read()
        lines = txt.splitlines()
        if len(lines) < 55 or len(txt) < 2500:
            errors.append(f"Module README too brief ({len(lines)} lines): {mod}/README.md")
        if f"../assets/diagrams/{mod[:2]}-visual.svg" not in txt:
            errors.append(f"Module {mod} does not embed ../assets/diagrams/{mod[:2]}-visual.svg")
        if "../interactive/index.html" not in txt:
            errors.append(f"Module {mod} missing link to ../interactive/index.html")
        if "visual-lab" in txt:
            errors.append(f"Module {mod} contains stale visual-lab link")

    # Module 17 specific check: ensure questions have answers
    m17 = open(os.path.join(ROOT, "17-Linux-Interview-Questions", "README.md"), encoding="utf-8").read()
    q_count = len(re.findall(r"^### Q\d+\.", m17, re.M))
    ans_count = len(re.findall(r"\*\*Answer:\*\*", m17))
    if q_count < 15 or ans_count < q_count:
        errors.append(f"Module 17 Q&A mismatch: {q_count} questions vs {ans_count} answers")

    # 3. Labs
    for lab in REQUIRED_LABS:
        p = os.path.join(ROOT, "labs", lab, "README.md")
        if not os.path.isfile(p):
            errors.append(f"Missing lab README: labs/{lab}/README.md")
            continue
        txt = open(p, encoding="utf-8").read()
        if len(txt.splitlines()) < 35 or len(txt) < 1200:
            errors.append(f"Lab README too brief: labs/{lab}/README.md")

    # 4. SVGs
    svg_files = []
    for dp, _, fn in os.walk(os.path.join(ROOT, "assets")):
        for f in fn:
            if f.endswith(".svg"):
                svg_files.append(os.path.join(dp, f))
    for i in range(1, 19):
        expected_diag = os.path.join(ROOT, "assets", "diagrams", f"{i:02d}-visual.svg")
        if not os.path.isfile(expected_diag):
            errors.append(f"Missing module SVG diagram: assets/diagrams/{i:02d}-visual.svg")

    ns = "{http://www.w3.org/2000/svg}"
    for sp in svg_files:
        rel = os.path.relpath(sp, ROOT)
        raw = open(sp, encoding="utf-8").read()
        if "href=\"http" in raw or "<script" in raw.lower():
            errors.append(f"External dependency or script inside SVG: {rel}")
        try:
            r = ET.parse(sp).getroot()
            if not r.attrib.get("viewBox"):
                errors.append(f"Missing viewBox in SVG: {rel}")
            t = r.find(f"{ns}title")
            d = r.find(f"{ns}desc")
            if t is None or not (t.text or "").strip():
                errors.append(f"Missing <title> in SVG: {rel}")
            if d is None or not (d.text or "").strip():
                errors.append(f"Missing <desc> in SVG: {rel}")
        except ET.ParseError as ex:
            errors.append(f"Invalid XML in SVG {rel}: {ex}")

    # 5. Markdown links & image paths + recursive publication audit
    md_files = []
    all_text_files = []
    for dp, dn, fn in os.walk(ROOT):
        dn[:] = [d for d in dn if d not in (".git", "node_modules", "__pycache__", ".venv")]
        for f in fn:
            fp = os.path.join(dp, f)
            if f.endswith(".md"):
                md_files.append(fp)
            if f.endswith((".md", ".html", ".css", ".js", ".svg", ".json", ".sh", ".py")):
                all_text_files.append(fp)

    for mp in md_files:
        rel_mp = os.path.relpath(mp, ROOT)
        if not strict_final and rel_mp == "README.md":
            # Before final report exists, allow README listing FINAL-IMPLEMENTATION-REPORT.md? No, check everything else
            pass
        txt = open(mp, encoding="utf-8").read()
        # Strip fenced code blocks before extracting links to avoid example syntax false matches
        stripped = re.sub(r"```.*?```", "", txt, flags=re.S)
        links = re.findall(r"!?\[[^\]]*\]\(([^)]+)\)", stripped)
        for lk in links:
            target = lk.split("#", 1)[0].strip()
            if not target or target.startswith(("http://", "https://", "mailto:")):
                continue
            if not strict_final and target == "FINAL-IMPLEMENTATION-REPORT.md":
                continue
            if not check_exact_case_exists(os.path.dirname(mp), target):
                errors.append(f"Broken link/image in {rel_mp}: {lk}")

    # 6. Interactive HTML/JS link, ARIA, tag balance & DOM ID check
    html_path = os.path.join(ROOT, "interactive", "index.html")
    if not os.path.isfile(html_path):
        errors.append("Missing interactive/index.html")
    else:
        from html.parser import HTMLParser

        class StrictHtmlCheck(HTMLParser):
            def __init__(self):
                super().__init__()
                self.ids = []
                self.aria_refs = []
                self.stack = []
                self.voids = {"meta", "link", "input", "br", "hr", "img"}

            def handle_starttag(self, tag, attrs):
                ad = dict(attrs)
                if "id" in ad:
                    self.ids.append(ad["id"])
                for ak in ("aria-controls", "aria-labelledby"):
                    if ak in ad:
                        self.aria_refs.extend(ad[ak].split())
                if tag not in self.voids:
                    self.stack.append(tag)

            def handle_endtag(self, tag):
                if tag in self.voids:
                    return
                if not self.stack or self.stack[-1] != tag:
                    errors.append(f"Mismatched closing HTML tag </{tag}> in interactive/index.html")
                else:
                    self.stack.pop()

        html_txt = open(html_path, encoding="utf-8").read()
        parser = StrictHtmlCheck()
        parser.feed(html_txt)
        if parser.stack:
            errors.append(f"Unclosed HTML tags in interactive/index.html: {parser.stack}")
        if len(parser.ids) != len(set(parser.ids)):
            dups = [x for x in set(parser.ids) if parser.ids.count(x) > 1]
            errors.append(f"Duplicate HTML ids in interactive/index.html: {dups}")
        html_ids = set(parser.ids)
        for ref in parser.aria_refs:
            if ref not in html_ids:
                errors.append(f"Broken ARIA reference '{ref}' in interactive/index.html")
        for attr in re.findall(r'(?:src|href)="([^"]+)"', html_txt):
            target = attr.split("#", 1)[0]
            if not target or target.startswith(("http://", "https://")):
                continue
            if not check_exact_case_exists(os.path.dirname(html_path), target):
                errors.append(f"Broken asset/doc link in interactive/index.html: {attr}")
        js_dir = os.path.join(ROOT, "interactive")
        for dp, _, fn in os.walk(js_dir):
            for f in fn:
                if f.endswith(".js"):
                    jtxt = open(os.path.join(dp, f), encoding="utf-8").read()
                    for gid in re.findall(r"getElementById\('([^']+)'\)", jtxt):
                        if gid not in html_ids:
                            errors.append(f"Missing DOM id '{gid}' referenced in {f}")

    # Check shell script LF line endings & shebang
    sh_path = os.path.join(ROOT, "scripts", "validate_scripts.sh")
    if os.path.isfile(sh_path):
        raw_sh = open(sh_path, "rb").read()
        if b"\r\n" in raw_sh:
            errors.append("CRLF line endings found in scripts/validate_scripts.sh (must be LF)")
        if not raw_sh.startswith(b"#!/usr/bin/env bash\n"):
            errors.append("scripts/validate_scripts.sh missing #!/usr/bin/env bash shebang")

    # 7. Recursive publication & secret scan (skip this validator's own pattern definitions)
    self_path = os.path.abspath(__file__)
    for tp in all_text_files:
        if os.path.abspath(tp) == self_path:
            continue
        rel_tp = os.path.relpath(tp, ROOT)
        low = open(tp, encoding="utf-8", errors="ignore").read().lower()
        for pat in PROHIBITED_STRINGS:
            if pat in low:
                errors.append(f"Prohibited or secret pattern '{pat}' found in {rel_tp}")

    # Check empty directories
    for dp, dn, fn in os.walk(ROOT):
        if not dn and not fn:
            warnings.append(f"Empty directory: {os.path.relpath(dp, ROOT)}")

    print(f"Checked {len(REQUIRED_MODULES)} modules, {len(REQUIRED_LABS)} labs, {len(svg_files)} SVGs, {len(md_files)} Markdown files, {len(all_text_files)} text files.")
    if warnings:
        print("WARNINGS:")
        for w in warnings:
            print("  -", w)
    if errors:
        print("FAILED CHECKS:")
        for e in errors:
            print("  -", e)
        sys.exit(1)
    print("ALL VALIDATION CHECKS PASSED.")


if __name__ == "__main__":
    main()
