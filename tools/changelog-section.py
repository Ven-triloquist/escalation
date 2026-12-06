"""Prints the CHANGELOG.md section for one version (used as GitHub release notes).
Fails when the section is missing, so a release never goes out without notes."""
import pathlib, sys

version = sys.argv[1]
text = pathlib.Path(__file__).resolve().parent.parent.joinpath("CHANGELOG.md").read_text(encoding="utf-8")
out, inside = [], False
for line in text.splitlines():
    if line.startswith("## "):
        if inside:
            break
        inside = line[3:].strip() == version
        continue
    if inside:
        out.append(line)
if not out:
    sys.exit(f"CHANGELOG.md has no '## {version}' section")
body = "\n".join(out).strip()
body += ("\n\n---\n**Install:** download `Escalation-Setup-%s.exe` and run it (no admin rights needed). "
         "Or use the portable zip: unpack anywhere and start `Escalation.exe`.\n"
         "Windows may show *Windows protected your PC* because the app is not code-signed: "
         "click **More info → Run anyway**. Needs the WebView2 runtime, which Windows 11 already has." % version)
sys.stdout.reconfigure(encoding="utf-8")
print(body)
