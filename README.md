# Escalation

An IT support career game: start as a trainee bench tech and work your way up to head of support.
Five stages, three hands-on jobs and a certification exam each: PC building, ticket triage, a live helpdesk
shift with SLA clocks, a Linux terminal wargame, a Windows network lab, a user directory console, broken
Linux servers, dispatching a team, running a major incident and spotting phishing.

## Layout

- `web/` is the game itself (plain HTML, CSS and JavaScript). The same files run as a Claude artifact page.
- `src/Escalation/` is a small WPF app that shows `web/` in WebView2, so it runs as a Windows app.
- `installer/Escalation.iss` is the per-user Inno Setup installer.

## Build

There is no local build. Every push to `main` makes GitHub Actions publish a self-contained `Escalation.exe`,
build the installer and portable zip, and create release `v<Version>` from the `<Version>` in
`src/Escalation/Escalation.csproj` and the matching section of `CHANGELOG.md`.

To ship a change: bump `<Version>`, add a `## x.y.z` section to `CHANGELOG.md`, push.

Save games live in `%LOCALAPPDATA%\Escalation\WebView2` and survive updates and uninstall.

Everything in the game is fictional. Contoso is Microsoft's own sample company name.
