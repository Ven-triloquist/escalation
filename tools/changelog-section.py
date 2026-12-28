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
body += ("\n\n---\n**Windows:** download `Escalation-Setup-{v}.exe` and run it (no admin rights needed), "
         "or unpack the portable zip and start `Escalation.exe`. "
         "Windows may show *Windows protected your PC* because the app is not code-signed: "
         "click **More info → Run anyway**.\n\n"
         "**Android:** open this page on your phone and tap `Escalation-{v}.apk`. "
         "It installs over the previous version and keeps your progress.").format(v=version)
sys.stdout.reconfigure(encoding="utf-8")
print(body)
