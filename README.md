# Escalation

An IT support career game: start as a trainee bench tech and work your way up to head of support.
Five stages with 22 hands-on jobs and a certification exam each: PC building, a job interview, support calls,
writing tickets, a live helpdesk shift, Linux, networks, Active Directory, Microsoft 365 with Entra ID and Intune,
Windows and phone repairs, broken servers, PowerShell, dispatching, incidents, changes and phishing.
Every job starts with a short lesson. A checklist of real tasks outside the game turns practice into CV lines.
Every run draws a new set of questions, tickets, faults and levels from bigger pools, and a daily shift
changes every day.

## Layout

- `web/` is the game itself (plain HTML, CSS and JavaScript). The same files run as a Claude artifact page.
- `src/Escalation/` is a small WPF app that shows `web/` in WebView2, so it runs as a Windows app.
- `installer/Escalation.iss` is the per-user Inno Setup installer.
- `android/` is the Android app (Kotlin, WebView). Gradle copies `web/` into the APK's assets. Package `dev.escalation`, signed with the key in `Projects/escalation-signing` (secrets `ESCALATION_KEYSTORE_B64` / `ESCALATION_KEYSTORE_PASSWORD`).
- `sync/` is the save-sync server: a Cloudflare Worker with one KV namespace on the free plan, at `https://escalation-sync.escalation-game.workers.dev`. Deploy changes with `npx wrangler deploy` from that folder. The apps store the save under a random 12-character sync code and merge progress (best score per job and exam wins, and a reset raises `gen`).

## Build

There is no local build. Every push to `main` makes GitHub Actions publish a self-contained `Escalation.exe`,
build the installer, the portable zip and the signed APK, and create release `v<Version>` from the `<Version>` in
`src/Escalation/Escalation.csproj` (the Android version is derived from it) and the matching section of `CHANGELOG.md`.

To ship a change: bump `<Version>`, add a `## x.y.z` section to `CHANGELOG.md`, push.

`node tools/playtest/run.mjs` plays the whole game in headless Chrome (about 15 seconds). The build runs it too, and a job
that can't be finished stops the release. A new job needs a lesson in `web/lessons.js` and a player in `tools/playtest/bot.js`.

Save games live in `%LOCALAPPDATA%\Escalation\WebView2` and survive updates and uninstall.

Everything in the game is fictional. Contoso is Microsoft's own sample company name.
