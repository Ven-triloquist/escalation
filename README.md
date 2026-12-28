# Escalation

An IT support career game: start as a trainee bench tech and work your way up to full administrator.
Six stages with 59 jobs and a certification exam each: PC building, a job interview, support calls,
writing tickets, a live helpdesk shift, the Command Prompt, Linux, HTML and CSS, settings files, script basics, networks, Active Directory, Microsoft 365 with Entra ID and Intune,
Windows and phone repairs, broken servers, PowerShell scripts, dispatching, incidents, changes and phishing, and then
Azure, hybrid identity, virtual machines, file servers, backup, security, monitoring, on-call work and projects.
Every job starts with a short lesson. In the first job you build a PC in 3D, or as a drawing if you prefer. An optional page, separate from the game, has three ideas per skill to try on real equipment. They turn practice into CV lines.
Every run draws a new set of questions, tickets, faults and levels from bigger pools, and a daily shift
changes every day.

## Layout

- `web/` is the game itself (plain HTML, CSS and JavaScript). The same files run as a Claude artifact page.
  Screens: Home, Jobs, Progress, Settings, Sync, a welcome page for new players, and the open job. `stack` in `web/game.js` is the way back.
- `src/Escalation/` is a small WPF app that shows `web/` in WebView2, so it runs as a Windows app.
- `installer/Escalation.iss` is the per-user Inno Setup installer.
- `android/` is the Android app (Kotlin, WebView). Gradle copies `web/` into the APK's assets. Package `dev.escalation`, signed with the key in `Projects/escalation-signing` (secrets `ESCALATION_KEYSTORE_B64` / `ESCALATION_KEYSTORE_PASSWORD`).
- `sync/` is the save-sync server: a Cloudflare Worker with one KV namespace on the free plan, at `https://escalation-sync.escalation-game.workers.dev`. Deploy changes with `npx wrangler deploy` from that folder. The apps store the save under a random 12-character sync code and merge progress (best score per job and exam wins, and a reset raises `gen`).

## Build

There is no local build. Every push to `main` makes GitHub Actions publish a self-contained `Escalation.exe`,
build the installer, the portable zip and the signed APK, and create release `v<Version>` from the `<Version>` in
`src/Escalation/Escalation.csproj` (the Android version is derived from it) and the matching section of `CHANGELOG.md`.

To ship a change: bump `<Version>`, add a `## x.y.z` section to `CHANGELOG.md`, push.

`node tools/playtest/run.mjs` plays the whole game in headless Chrome (about a minute). The build runs it too, and a job
that can't be finished stops the release. A new job needs a lesson and a player in `tools/playtest/bot.js`.

- `web/admin.js` holds the administrator jobs. A portal scenario is data: settings, tests that use them, and what counts as solved.
- `web/ps.js` is the practice PowerShell, `web/scripts.js` the script tasks. `node tools/test-ps.mjs` compares it with stored answers of
  the real Windows PowerShell 5.1 (`--record` asks the real one again, Windows only).
- `web/linux.js` is the practice Linux, `web/linuxjobs.js` its levels and servers. `node tools/test-linux.mjs` solves them all with
  `tools/linux-answers.mjs` and compares commands with stored answers of a real bash.
- `web/netbuild.js` is the network builder (devices, VLANs, routing, DHCP, DNS). `node tools/test-net.mjs` checks every assignment.
- `web/trace.js` makes the attack cases, new names and times on every play. `web/extra.js` holds quizzes, setups and lessons of 0.14.0,
  and puts every new job in its place in the career.
- `web/cmd.js` is the practice Command Prompt, `web/cmdjobs.js` its tasks. `node tools/test-cmd.mjs` solves them, and on Windows compares
  commands and batch files with the real cmd.
- `web/code.js` holds the editor and the tasks for web pages, settings files and script basics (`node tools/test-code.mjs`; the pages themselves
  are judged in Chrome, playtest mode `web`). `web/more.js` holds the lessons and exam questions of 0.15.0 and puts those jobs in the career.
- `web/guide.js` runs tasks with small steps, `web/firststeps.js` holds those tasks and the warm-ups. `node tools/test-guide.mjs` types every
  step the way its hint says, and checks that a step can't be finished with the one before it.
- `node tools/test-bash.mjs` compares if, for and while in the practice Linux with the bash on this computer.
- Unfinished typing is kept in `localStorage` under `escalation-drafts`, outside the save, so it doesn't sync.
- `node tools/test-content.mjs` checks every task: the good answer passes, doing nothing fails, no part of a fix can be left out, and
  the right answer to a question isn't recognisable by its length.
- The save's `finished` means "first five stages passed", so versions before 0.7.0 can share a save. Stage 6 is derived from it.

Save games live in `%LOCALAPPDATA%\Escalation\WebView2` and survive updates and uninstall.

Everything in the game is fictional. Contoso is Microsoft's own sample company name.
