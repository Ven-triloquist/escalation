// The two scripting jobs. The player's script runs on made-up companies it hasn't seen, so only a script that really works passes.
//   start = what is in the editor   world = a fresh company (n = which one)   check(world, result, n) = "" when good, else what's wrong
//   good = one good answer (the playtest runs it, and the player sees it afterwards)
window.GAME.scripts = (() => {
const day = 864e5, ago = d => new Date(Date.now() - d * day), low = s => String(s).toLowerCase();
const U = (Name, SamAccountName, Department, x) => ({ Name, SamAccountName, Department, Enabled: true, LockedOut: false, days: 3, ...x });
const people = () => [U("Maria Jansen", "mjansen", "Finance"), U("Pieter de Wit", "pdewit", "Sales"), U("Aisha Khan", "akhan", "HR"), U("Tom Meijer", "tmeijer", "IT"), U("Lotte Visser", "lvisser", "Sales"), U("Sven Bakker", "sbakker", "Finance"), U("Daan Smit", "dsmit", "Sales"), U("Julia Mulder", "jmulder", "Finance"), U("Backup service", "svc-backup", "Service", { days: 400 })];
const file = (w, p) => (w.files || []).find(f => low(f.FullName) === low(p));
const names = l => l.map(x => x.Name).join(", ");
const flat = r => r.text.replace(/\s+/g, " ");

const basics = [
  { title: "Warn before the disk is full", brief: "Every morning somebody opens three servers to look at the free space. Write a script that does it. For each disk with less than 15% free, print one line: LOW, the computer and the drive, like LOW FS01 D:. Print nothing for the other disks.",
    start: `$servers = "FS01", "FS02", "SQL01"

foreach ($server in $servers) {
    $disks = Get-CimInstance Win32_LogicalDisk -ComputerName $server -Filter "DriveType=3"
    # DriveType=3 means a fixed disk, not a USB stick or DVD
    # $disks has DeviceID, FreeSpace and Size for each disk

}`,
    world: n => ({ computers: { FS01: { disks: [["C:", 3, 60e9, 128e9], ["D:", 3, n ? 900e9 : 120e9, 2000e9]] }, FS02: { disks: [["C:", 3, n ? 9e9 : 70e9, 128e9], ["E:", 5, 0, 4e9]] }, SQL01: { disks: [["C:", 3, 50e9, 128e9], ["E:", 3, 151e9, 1000e9], ["F:", 3, n ? 20e9 : 149e9, n ? 500e9 : 1000e9]] } } }),
    check: (w, r, n) => { const want = n ? ["LOW FS02 C:", "LOW SQL01 F:"] : ["LOW FS01 D:", "LOW SQL01 F:"], got = r.text.split("\n").map(x => x.trim()).filter(x => /\S/.test(x)), miss = want.filter(x => !got.some(g => low(g).startsWith(low(x)))), extra = got.filter(g => !want.some(x => low(g).startsWith(low(x)))); return miss.length ? `Missing: ${miss.join(", ")}.` : extra.length ? `This shouldn't be printed: ${extra[0].slice(0, 60)}` : ""; },
    hints: ["Loop over $disks with a second foreach.", "The part that is free is $disk.FreeSpace / $disk.Size. 15% is 0.15.", 'if ($disk.FreeSpace / $disk.Size -lt 0.15) { "LOW $server $($disk.DeviceID)" }'],
    good: `$servers = "FS01", "FS02", "SQL01"

foreach ($server in $servers) {
    $disks = Get-CimInstance Win32_LogicalDisk -ComputerName $server -Filter "DriveType=3"
    foreach ($disk in $disks) {
        if ($disk.FreeSpace / $disk.Size -lt 0.15) {
            "LOW $server $($disk.DeviceID)"
        }
    }
}`, learn: "In real life skip disks without a size (if ($disk.Size -and ...)), or you divide by zero. Compare percentages, not gigabytes: 100 GB free is a lot on one disk and almost nothing on another." },

  { title: "Repair: the wrong temp gets disabled", brief: "A colleague wrote this to disable the accounts of the Sales temps: people in Sales whose title is Temp. In the test it also disabled a temp in another department. Find the mistake and repair it.",
    start: `$users = Get-ADUser -Filter * -Properties Department, Title

foreach ($user in $users) {
    if ($user.Department = "Sales" -and $user.Title -eq "Temp") {
        Disable-ADAccount -Identity $user.SamAccountName
    }
}`,
    world: n => ({ users: people().map(u => ({ ...u, Title: (n ? ["dsmit", "mjansen"] : ["pdewit", "akhan"]).includes(u.SamAccountName) ? "Temp" : "Employee" })) }),
    check: (w, r, n) => { const want = n ? "dsmit" : "pdewit", off = w.users.filter(u => !u.Enabled), wrong = off.filter(u => u.SamAccountName !== want); return wrong.length ? `Disabled, but should have stayed on: ${names(wrong)}.` : off.length ? "" : "The Sales temp is still enabled."; },
    hints: ["In PowerShell one = always means: put this value in here. It never compares.", "Comparing is -eq. Look at both halves of the condition.", 'if ($user.Department -eq "Sales" -and $user.Title -eq "Temp")'],
    good: `$users = Get-ADUser -Filter * -Properties Department, Title

foreach ($user in $users) {
    if ($user.Department -eq "Sales" -and $user.Title -eq "Temp") {
        Disable-ADAccount -Identity $user.SamAccountName
    }
}`, learn: "One = assigns, -eq compares. The department was never compared, only the title. And -WhatIf on the first run would have shown the damage before it happened." },

  { title: "A report for the auditor", brief: "The auditor wants a CSV file with everyone who hasn't signed in for 90 days or more. Save it as C:\\Reports\\inactive.csv with exactly three columns: Name, SamAccountName and LastLogonDate, the longest absent first. Leave out accounts that start with svc-. The date of 90 days ago is (Get-Date).AddDays(-90), and an older date is smaller: -lt. Export-Csv with -NoTypeInformation leaves out a line Excel can't read.",
    start: `# LastLogonDate only comes along when you ask for it
$users = Get-ADUser -Filter * -Properties LastLogonDate

`,
    world: n => ({ dirs: ["C:\\Reports"], users: people().map(u => ({ ...u, days: ({ ...(n ? { lvisser: 91, tmeijer: 300, akhan: 120, sbakker: 84 } : { sbakker: 140, dsmit: 203, jmulder: 97, lvisser: 86 }), "svc-backup": 400 })[u.SamAccountName] ?? u.days })) }),
    check: (w, r, n) => { const f = file(w, "C:\\Reports\\inactive.csv"); if (!f) return "There is no file C:\\Reports\\inactive.csv."; if (/pageHeaderEntry/.test(f.text)) return "The file is full of layout codes. Format-Table is for the screen only: use Select-Object before Export-Csv."; const rows = window.PSH.parseCsv(f.text, /^[^,\n]*;/.test(f.text) ? ";" : ","), c = rows[0] ? Object.keys(rows[0]).join(", ") : ""; if (/^#TYPE/.test(f.text)) return "The first line is #TYPE ..., which Excel shows as a strange row. Add -NoTypeInformation."; if (low(c) !== "name, samaccountname, lastlogondate") return `The columns are: ${c || "none"}. Wanted: Name, SamAccountName, LastLogonDate.`; const got = rows.map(x => x[Object.keys(x)[1]]).join(), want = (n ? ["tmeijer", "akhan", "lvisser"] : ["dsmit", "sbakker", "jmulder"]).join(); return got === want ? "" : got.split(",").sort().join() === want.split(",").sort().join() ? "The right people, but not in the right order: the longest absent comes first." : /svc-/.test(got) ? "The service account is still in the list." : `In the file: ${got || "nobody"}. That isn't everyone who has been away for 90 days or more, and only them.`; },
    hints: ["$limit = (Get-Date).AddDays(-90) is the date 90 days ago. Older means smaller: -lt $limit.", "Filter with Where-Object, then Sort-Object LastLogonDate, then Select-Object with the three columns, then Export-Csv.", "Two conditions: { $_.LastLogonDate -lt $limit -and $_.SamAccountName -notlike \"svc-*\" }"],
    good: `$limit = (Get-Date).AddDays(-90)
$users = Get-ADUser -Filter * -Properties LastLogonDate

$users |
    Where-Object { $_.LastLogonDate -lt $limit -and $_.SamAccountName -notlike "svc-*" } |
    Sort-Object LastLogonDate |
    Select-Object Name, SamAccountName, LastLogonDate |
    Export-Csv C:\\Reports\\inactive.csv -NoTypeInformation`, learn: "Filter, sort, select, export: nearly every report is these four steps. This date can be up to two weeks behind. An empty date also counts as old, so a brand-new colleague can be in your list: decide what to do with those." },

  { title: "A function for logon names", brief: "Everyone types logon names in their own way. Write a function New-LogonName with the parameters -First and -Last. It returns the first letter of the first name plus the whole last name, in small letters, without spaces. Finn de Jong becomes fdejong.",
    start: `function New-LogonName {
    param(
        [string]$First,
        [string]$Last
    )

}

New-LogonName -First "Finn" -Last "de Jong"`,
    tests: [["Finn", "de Jong", "fdejong"], ["Mila", "Hendriks", "mhendriks"], ["Omar", "van den Berg", "ovandenberg"]],
    world: () => ({}), after: (n, t) => t.tests.map(x => `New-LogonName -First "${x[0]}" -Last "${x[1]}"`).join("\n"),
    check: (w, r, n, t) => { const got = r.out.slice(-3).map(x => typeof x === "string" ? x : ""); if (/not recognized/.test(r.text)) return "There is no function New-LogonName yet."; for (let i = 0; i < 3; i++) { const [f, l, want] = t.tests[i]; if (got[i] !== want) return `${f} ${l} should give ${want}, but gives ${got[i] ? `"${got[i]}"` : "nothing the caller can use"}.`; } return ""; },
    hints: ["The first letter: $First.Substring(0, 1). Text sticks together with +.", 'Spaces away: $Last -replace " ", "" or $Last.Replace(" ", "").', '($First.Substring(0, 1) + $Last.Replace(" ", "")).ToLower()'],
    good: `function New-LogonName {
    param(
        [string]$First,
        [string]$Last
    )
    ($First.Substring(0, 1) + $Last.Replace(" ", "")).ToLower()
}

New-LogonName -First "Finn" -Last "de Jong"`, learn: "A function returns what it outputs. Write-Host only shows text on the screen: a caller can't use it. Real names also have accents and doubles, so the next step is checking whether the name is taken." },

  { title: "Folders that may already exist", brief: "Every department needs a folder under D:\\Shares: Finance, Sales, HR, IT and Legal. Some already exist, and which ones differs per office. The script must run anywhere without red errors, also the second time. Test-Path says whether a folder is already there.",
    start: `$departments = "Finance", "Sales", "HR", "IT", "Legal"

foreach ($department in $departments) {

}`,
    world: n => ({ dirs: n ? ["D:\\Shares\\IT"] : ["D:\\Shares\\Finance", "D:\\Shares\\HR"], files: [{ FullName: n ? "D:\\Shares\\IT\\keys.txt" : "D:\\Shares\\HR\\contracts.docx", text: "keep me" }] }), twice: true,
    check: (w, r) => { const miss = ["Finance", "Sales", "HR", "IT", "Legal"].filter(d => ![...w.dirs, ...w.files.map(f => f.FullName.replace(/\\[^\\]+$/, ""))].some(x => low(x) === low("D:\\Shares\\" + d))); return miss.length ? `Missing: ${miss.join(", ")}.` : w.gone.length || !w.files.length ? "A file that was already there is gone. Never delete a folder to make it again." : r.errors ? "All folders are there, but the script shows errors for folders that already existed." : ""; },
    hints: ['Test-Path "D:\\Shares\\$department" says whether it exists.', "Turn it around with -not: if (-not (Test-Path ...)) { ... }", 'New-Item -Path "D:\\Shares\\$department" -ItemType Directory'],
    good: `$departments = "Finance", "Sales", "HR", "IT", "Legal"

foreach ($department in $departments) {
    $path = "D:\\Shares\\$department"
    if (-not (Test-Path $path)) {
        New-Item -Path $path -ItemType Directory | Out-Null
    }
}`, learn: "Check first, then act. A script you can safely run twice is called idempotent, and it's what makes automation dependable." },

  { title: "Repair: strange mails", brief: "This script makes a welcome text for each new colleague. The texts come out wrong: they show a long directory path instead of a name. Repair it, so that the lines read like: Welcome Maria Jansen, your logon name is mjansen.",
    start: `$users = Get-ADUser -Filter "Department -eq 'Finance'"

foreach ($user in $users) {
    "Welcome $user.Name, your logon name is $user.SamAccountName."
}`,
    world: n => ({ users: people().filter(u => n || u.SamAccountName !== "sbakker") }),
    check: (w, r) => { const want = w.users.filter(u => u.Department === "Finance").map(u => `Welcome ${u.Name}, your logon name is ${u.SamAccountName}.`), got = r.text.split("\n").map(x => x.trim()).filter(Boolean); return got.length === want.length && want.every(x => got.includes(x)) ? "" : `It prints: ${(got[0] || "nothing").slice(0, 90)}`; },
    hints: ["Inside double quotes PowerShell only fills in the variable, not what comes after the dot.", "Put $( ) around it: $($user.Name)."],
    good: `$users = Get-ADUser -Filter "Department -eq 'Finance'"

foreach ($user in $users) {
    "Welcome $($user.Name), your logon name is $($user.SamAccountName)."
}`, learn: "\"$user.Name\" fills in $user and then types .Name behind it. For a property you need $( )." },

  { title: "Clean up old logs", brief: "C:\\Logs fills the disk. Delete the .log files that are older than 30 days. Keep newer logs, and keep every file of another type, however old. The folders below C:\\Logs count too.",
    start: `$limit = (Get-Date).AddDays(-30)

`,
    world: n => ({ files: [["app.log", 45], ["app-new.log", 3], ["web\\access.log", 90], ["web\\access-today.log", 0.2], ["licence.txt", 700], ["web\\settings.xml", 400], ["db\\audit.log", n ? 29 : 31], ["catalog.logic", 200]].map(([p, d]) => ({ FullName: "C:\\Logs\\" + p, text: "x", date: ago(d) })) }),
    check: (w, r, n) => { const old = ["app.log", "web\\access.log", ...(n ? [] : ["db\\audit.log"])], left = old.filter(p => file(w, "C:\\Logs\\" + p)), wrong = w.gone.filter(p => !old.some(o => low("C:\\Logs\\" + o) === low(p))); return wrong.length ? (/\.log\w/i.test(wrong[0]) ? `Deleted, but had to stay: ${wrong[0].replace(/^C:\\Logs\\/i, "")}. In Windows, -Filter *.log also finds names like .logic. Check the ending as well: $_.Extension -eq ".log".` : `Deleted, but had to stay: ${wrong[0]}.`) : left.length ? `Still there: ${left[0]}.` : ""; },
    hints: ["Get-ChildItem C:\\Logs -Filter *.log -Recurse -File gives the log files. Look closely at the list: is every file really a .log?", "Older than the limit: Where-Object { $_.LastWriteTime -lt $limit }", "Add $_.Extension -eq \".log\" to the condition. Then add | Remove-Item, with -WhatIf for a test run."],
    good: `$limit = (Get-Date).AddDays(-30)

Get-ChildItem C:\\Logs -Filter *.log -Recurse -File |
    Where-Object { $_.Extension -eq ".log" -and $_.LastWriteTime -lt $limit } |
    Remove-Item`, learn: "In Windows PowerShell -Filter *.log can also return .logic or .log1 files, so check the extension before you delete. Run it with -WhatIf first and read the list. A delete script that is almost right is the most expensive kind." }
];

const hires = n => [["Finn de Jong", "fdejong", "Sales"], ["Mila Hendriks", "mhendriks", "Finance"], n ? ["Lotte Visser", "lvisser", "Sales"] : ["Tom Meijer", "tmeijer", "IT"], ["Omar Aziz", "oaziz", "Sales"]];
const svc = (st, x) => ({ Name: "Spooler", DisplayName: "Print Spooler", Status: st, StartType: "Automatic", ...x });
const auto = [
  { title: "New colleagues from a list", brief: "HR sends C:\\Temp\\hires.csv (Name, Sam, Department). Create an enabled account for each row, with the password in $pw. One row always turns out to exist already. The script must go on with the others and write a line to C:\\Logs\\hires.log for every account that failed, with the logon name in it.",
    start: `$pw = ConvertTo-SecureString "Welcome-2026!x" -AsPlainText -Force   # only for this lab
$rows = Import-Csv C:\\Temp\\hires.csv

foreach ($row in $rows) {
    New-ADUser -Name $row.Name -SamAccountName $row.Sam -Department $row.Department -AccountPassword $pw -Enabled $true
}`,
    world: n => ({ dirs: ["C:\\Logs"], users: people(), files: [{ FullName: "C:\\Temp\\hires.csv", text: ["Name,Sam,Department", ...hires(n).map(h => h.join(","))].join("\n") }] }),
    check: (w, r, n) => { const h = hires(n), miss = h.filter((x, i) => i !== 2 && !w.users.some(u => u.SamAccountName === x[1] && u.isNew)), l = file(w, "C:\\Logs\\hires.log"); if (miss.length) return `No account for ${miss[0][0]}.`; const dep = h.find((x, i) => i !== 2 && w.users.some(u => u.SamAccountName === x[1] && u.Department !== x[2])); if (dep) return `${dep[0]} should be in ${dep[2]}. The department isn't filled in.`; if (w.users.some(u => u.isNew && !u.Enabled)) return "The new accounts exist, but they are disabled."; if (!l) return "Nothing is written to C:\\Logs\\hires.log. In the morning nobody knows that one account failed."; if (!low(l.text).includes(h[2][1])) return `The log doesn't say which account failed (${h[2][1]}).`; if (h.some((x, i) => i !== 2 && low(l.text).includes(x[1]))) return "The log also names accounts that went well. Only the failures belong there."; return r.errors ? "It works, but still shows red text for an error you already handle." : ""; },
    hints: ["Put the New-ADUser line in try { }, and what must happen when it fails in catch { }.", "The error text is in $_.Exception.Message. In the catch block $_ is the error, and $row is still the row.", 'catch { Add-Content C:\\Logs\\hires.log "$($row.Sam): $($_.Exception.Message)" }'],
    good: `$pw = ConvertTo-SecureString "Welcome-2026!x" -AsPlainText -Force   # only for this lab
$rows = Import-Csv C:\\Temp\\hires.csv

foreach ($row in $rows) {
    try {
        New-ADUser -Name $row.Name -SamAccountName $row.Sam -Department $row.Department -AccountPassword $pw -Enabled $true -ErrorAction Stop
    }
    catch {
        Add-Content C:\\Logs\\hires.log "$($row.Sam): $($_.Exception.Message)"
    }
}`, learn: "The try stands inside the loop: one bad row costs one row. Around the loop, it would cost everyone after it. And in real life a password never stands in the script: give each account its own random one." },

  { title: "Print service on four servers", brief: "On some print servers the Spooler has stopped. Start it where it is stopped and leave the others alone: a restart in office hours loses jobs. One server is switched off. Print one line for each server that can't be reached: OFFLINE and its name.",
    start: `$servers = "PRINT01", "PRINT02", "PRINT03", "PRINT04"

`,
    world: n => ({ computers: Object.fromEntries(["PRINT01", "PRINT02", "PRINT03", "PRINT04"].map((c, i) => [c, { online: i !== (n ? 0 : 2), services: [svc((n ? i % 2 : !(i % 2)) ? "Running" : "Stopped"), { Name: "W32Time", DisplayName: "Windows Time", Status: "Stopped", StartType: "Manual" }] }])) }),
    check: (w, r, n) => { const off = n ? "PRINT01" : "PRINT03", c = Object.entries(w.computers), down = c.filter(([k, x]) => x.online && x.services[0].Status !== "Running"), re = c.filter(([, x]) => x.services[0].restarted), lines = r.text.split("\n").filter(l => /OFFLINE/i.test(l)); return down.length ? `The Spooler on ${down[0][0]} is still stopped.` : re.length ? `The Spooler on ${re[0][0]} was interrupted: it was running already. Start only the ones that are stopped.` : c.some(([, x]) => x.services[1].Status === "Running") ? "Another service was started too." : !lines.length ? "Nobody gets to know that a server can't be reached." : lines.some(l => !l.includes(off)) || lines.length > 1 ? "The OFFLINE lines aren't right: only the server that is off belongs there." : r.errors ? "It works, but still shows red text for the server that is off. Test the connection first, or catch the error." : ""; },
    hints: ["Test-Connection -ComputerName $server -Count 1 -Quiet gives True or False.", "Work on another server goes in Invoke-Command -ComputerName $server -ScriptBlock { ... }", "In the block: Get-Service Spooler | Where-Object Status -eq 'Stopped' | Start-Service"],
    good: `$servers = "PRINT01", "PRINT02", "PRINT03", "PRINT04"

foreach ($server in $servers) {
    if (Test-Connection -ComputerName $server -Count 1 -Quiet) {
        Invoke-Command -ComputerName $server -ScriptBlock {
            Get-Service Spooler | Where-Object Status -eq "Stopped" | Start-Service
        }
    }
    else {
        "OFFLINE $server"
    }
}`, learn: "Start-Service on a running service does nothing, so the filter isn't even needed here. Restart-Service does do harm. A ping can be blocked by a firewall: for a stricter check, catch the error of Invoke-Command." },

  { title: "Repair: the catch that never catches", brief: "This script copies the settings file of each site to the backup folder, and should print FAILED with the name when a copy fails. The file of one site is missing. You see red text, then OK, and never FAILED. Repair it.",
    start: `foreach ($site in "web1", "web2", "web3") {
    try {
        Copy-Item "C:\\Site\\$site.config" C:\\Backup
        "OK $site"
    }
    catch {
        "FAILED $site"
    }
}`,
    world: n => ({ dirs: ["C:\\Backup"], files: ["web1", "web2", "web3"].filter((d, i) => i !== (n ? 0 : 1)).map(s => ({ FullName: `C:\\Site\\${s}.config`, text: "<ok/>" })) }),
    check: (w, r, n) => { const f = n ? "web1" : "web2", t = r.text.split("\n").map(x => x.trim()), other = ["web1", "web2", "web3"].filter(x => x !== f), said = (word, s) => t.some(x => new RegExp(`^${word}:? ${s}(?!\\w)`, "i").test(x)); if (file(w, `C:\\Site\\${f}.config`)) return "The missing file has been made. That hides the problem: the script had to report it."; return !said("FAILED", f) ? `No line FAILED ${f}.` : said("OK", f) ? `It says OK and FAILED for ${f}.` : other.some(x => !said("OK", x) || !file(w, `C:\\Backup\\${x}.config`)) ? "The other two must still be copied and say OK." : r.errors ? "Red text is still shown." : ""; },
    hints: ["Many commands report an error and simply go on. try only reacts to errors that stop.", "You can turn the first kind into the second for one command, with -ErrorAction."],
    good: `foreach ($site in "web1", "web2", "web3") {
    try {
        Copy-Item "C:\\Site\\$site.config" C:\\Backup -ErrorAction Stop
        "OK $site"
    }
    catch {
        "FAILED $site"
    }
}`, learn: "Without -ErrorAction Stop most errors don't reach the catch block, and your script happily reports OK. This is the most common hidden mistake in scripts that \"always worked\"." },

  { title: "Licences for everyone who has none", brief: "Give every Microsoft 365 user without a licence the licence Business Premium (SkuPartNumber SPB). Some have no usage location: set it to NL first. Don't touch people who already have a licence, and skip guests and accounts that are switched off. Switched on: $u.AccountEnabled. Guest: $u.UserType -eq \"Guest\". No licence: $u.AssignedLicenses.Count -eq 0. Ask for these fields with -Property.",
    start: `Connect-MgGraph -Scopes User.ReadWrite.All, Organization.Read.All

$sku = Get-MgSubscribedSku | Where-Object SkuPartNumber -eq "SPB"
$users = Get-MgUser -All

`,
    world: n => ({ skus: [{ n: "SPB", id: "cbdc14ab-d96c-4c30-b9f4-6ada7cdc1d46", max: 25 }, { n: "EXCHANGESTANDARD", id: "4b9405b0-7788-4568-add1-99614e613b69", max: 10 }], mg: [["Maria Jansen", "NL", 1], ["Omar Aziz", "", 0], ["Finn de Jong", "NL", 0], ["Lotte Visser", "BE", n ? 0 : 1], ["Old Temp", "", 0, false], ["Zoe Willems", n ? "" : "NL", 0], ["Anna Vos", "NL", 0, true, "Guest"]].map(([DisplayName, UsageLocation, l, on, UserType], i) => ({ DisplayName, Id: `0a1b2c3${i}-1111-4222-8333-44445555666${i}`, UserPrincipalName: low(DisplayName[0] + DisplayName.split(" ").pop()) + "@contoso.com", UsageLocation, UserType: UserType || "Member", enabled: on !== false, lic: l ? [i ? "4b9405b0-7788-4568-add1-99614e613b69" : "cbdc14ab-d96c-4c30-b9f4-6ada7cdc1d46"] : [] })) }),
    check: (w, r, n) => { const S = w.skus[0].id, u = w.mg, no = u.filter(x => x.enabled && !x.lic.length && x.UserType === "Member"), old = u.find(x => !x.enabled), twice = u.find(x => x.lic.length > 1); return no.length ? `Still without a licence: ${no.map(x => x.DisplayName).join(", ")}.` : old.lic.length ? "Old Temp is switched off and now costs money every month." : u.some(x => x.UserType === "Guest" && x.lic.length) ? "Anna Vos is a guest from another company. She now costs you a licence." : twice ? `${twice.DisplayName} already had a licence and now has two.` : u.some(x => x.DisplayName === "Lotte Visser" && x.UsageLocation !== "BE") ? "Lotte Visser works in Belgium. Her usage location was already set and is now wrong." : !n && u.find(x => x.DisplayName === "Lotte Visser").lic.includes(S) ? "Lotte Visser already had a different licence." : r.errors ? "It works, but there is still red text. Read what it says." : ""; },
    hints: ["Get-MgUser leaves most fields empty. Ask for them: -Property Id, DisplayName, UsageLocation, AssignedLicenses, AccountEnabled, UserType", "No licence: $_.AssignedLicenses.Count -eq 0. Switched on: $_.AccountEnabled. Not a guest: $_.UserType -ne \"Guest\".", "Set-MgUserLicense -UserId $user.Id -AddLicenses @{SkuId = $sku.SkuId} -RemoveLicenses @()"],
    good: `Connect-MgGraph -Scopes User.ReadWrite.All, Organization.Read.All

$sku = Get-MgSubscribedSku | Where-Object SkuPartNumber -eq "SPB"
$users = Get-MgUser -All -Property Id, DisplayName, UsageLocation, AssignedLicenses, AccountEnabled, UserType

foreach ($user in $users) {
    if ($user.UserType -ne "Guest" -and $user.AccountEnabled -and $user.AssignedLicenses.Count -eq 0) {
        if (-not $user.UsageLocation) {
            Update-MgUser -UserId $user.Id -UsageLocation NL
        }
        Set-MgUserLicense -UserId $user.Id -AddLicenses @{ SkuId = $sku.SkuId } -RemoveLicenses @() | Out-Null
    }
}`, learn: "Graph only sends the fields you ask for. An empty field then looks like \"no licence\", and a script believes it. Leave out emergency accounts too. In larger companies you put people in a group that has the licence, and nobody needs this script." },

  { title: "A safe way to say goodbye", brief: "Write a function Disable-Leaver with one parameter, -Identity. It disables the account, takes it out of all groups in $groups and moves it to the OU Leavers. It must refuse accounts that start with svc-: change nothing and give an error with throw.",
    start: `function Disable-Leaver {
    param([Parameter(Mandatory)][string]$Identity)

    $user = Get-ADUser -Identity $Identity
    $groups = Get-ADPrincipalGroupMembership -Identity $Identity | Where-Object Name -ne "Domain Users"

}

Disable-Leaver -Identity sbakker`,
    world: n => ({ users: people(), groups: { "Finance-Users": ["mjansen", "sbakker", "jmulder"], "FIN-Share-RW": ["sbakker"], "Backup Operators": ["svc-backup"], "Sales-Users": ["pdewit", "dsmit"] }, n }),
    after: () => "try { Disable-Leaver -Identity svc-backup; 'NOT REFUSED' } catch { 'REFUSED' }\nDisable-Leaver -Identity dsmit",
    check: (w, r) => { const u = s => w.users.find(x => x.SamAccountName === s), in_ = s => Object.keys(w.groups).filter(g => w.groups[g].includes(s)); if (!u("svc-backup").Enabled || !in_("svc-backup").length || u("svc-backup").OU === "Leavers") return "The service account was changed. Tonight's backup fails."; if (!/(^|\n)REFUSED/.test(r.text)) return "svc-backup must be refused with an error, so that the caller knows. Use throw."; for (const s of ["sbakker", "dsmit"]) { if (u(s).Enabled) return `${u(s).Name} is still enabled.`; if (in_(s).length) return `${u(s).Name} is still a member of ${in_(s)[0]}.`; if (u(s).OU !== "Leavers") return `${u(s).Name} isn't in the OU Leavers.`; } return in_("mjansen").length && in_("pdewit").length && u("mjansen").Enabled ? r.errors ? "It works, but there is red text. Read what it says." : "" : "Someone else lost their access."; },
    hints: ['Begin with the refusal, right after Get-ADUser: if ($user.SamAccountName -like "svc-*") { throw "..." }. After throw nothing else runs.', "foreach ($group in $groups) { Remove-ADGroupMember -Identity $group -Members $Identity -Confirm:$false }", 'Move-ADObject -Identity $user.DistinguishedName -TargetPath "OU=Leavers,DC=contoso,DC=local"'],
    good: `function Disable-Leaver {
    param([Parameter(Mandatory)][string]$Identity)

    $user = Get-ADUser -Identity $Identity
    if ($user.SamAccountName -like "svc-*") { throw "$Identity is a service account." }

    $groups = Get-ADPrincipalGroupMembership -Identity $Identity | Where-Object Name -ne "Domain Users"

    Disable-ADAccount -Identity $Identity
    foreach ($group in $groups) {
        Remove-ADGroupMember -Identity $group -Members $Identity -Confirm:$false
    }
    Move-ADObject -Identity $user.DistinguishedName -TargetPath "OU=Leavers,DC=contoso,DC=local"
}

Disable-Leaver -Identity sbakker`, learn: "Refuse first, change later. Test the account you found, not the text somebody typed: a full path like CN=svc-backup,... would slip through. And write down which groups you removed: next month somebody comes back." },

  { title: "Let it run by itself", brief: "The script C:\\Scripts\\report.ps1 must run every day at 07:00, also when nobody is signed in. Register it as the task Daily report. Run it as the managed service account CONTOSO\\gmsa-report$, not as a person and not with a password in the script. In the end: Register-ScheduledTask -TaskName \"Daily report\" -Action $action -Trigger $trigger -Principal $principal. -LogonType Password in the principal means: Windows gets the password itself.",
    start: `# powershell.exe -NoProfile -File <script> starts a script
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ""

`,
    world: () => ({ files: [{ FullName: "C:\\Scripts\\report.ps1", text: "Get-Date" }], tasks: [] }),
    check: (w, r, n, x, code = "") => { const t = (w.tasks || []).find(x => low(x.name) === "daily report"), p = /(\$\w+)\s*=\s*New-ScheduledTaskPrincipal/i.exec(code); if (!t) return "There is no task called Daily report."; if (!/^(.*\\)?(powershell|pwsh)(\.exe)?$/i.test((t.action && t.action.Execute) || "")) return "The task must start powershell.exe."; const a = (t.action && t.action.Arguments) || ""; if (!/-file\s+("?)c:\\scripts\\report\.ps1\1(\s|$)/i.test(a)) return "The task starts PowerShell, but not C:\\Scripts\\report.ps1. Use -File, and no single quotes around the path."; if (!t.trigger || t.trigger.Kind !== "Daily" || t.trigger.At !== "07:00") return "The task doesn't start every day at 07:00."; if (t.pw) return "A password in a script can be read by anyone who opens it. A managed service account doesn't need one."; if (!t.user && p && !/-Principal\b/i.test(code)) return `You made the account in ${p[1]}, but the task doesn't use it yet. Add -Principal ${p[1]}.`; if (!t.user && !/-Principal\b/i.test(code)) return `You haven't said who runs it, so it runs as the person who made it. Make the account with New-ScheduledTaskPrincipal, then add -Principal ${p ? p[1] : "$principal"}.`; if (!/^contoso(\.local)?\\gmsa-report\$$/i.test(t.user || "")) return `It runs as ${t.user ? `"${t.user}"` : "the person who made it"}. Use CONTOSO\\gmsa-report$.${/^contoso(\.local)?\\gmsa-report$/i.test(t.user || "") ? " The $ at the end is gone: between double quotes $ is special. Use single quotes around the name." : ""}`; if (!/^password$/i.test(t.logon || "")) return `The logon type is ${t.logon}${/^interactive$/i.test(t.logon) ? ", so the task only runs while that account is signed in" : ""}. For a managed service account, make a principal with -LogonType Password.`; return r.errors ? "It works, but there is red text. Read what it says." : ""; },
    hints: ["The argument is: -NoProfile -File C:\\Scripts\\report.ps1", "New-ScheduledTaskTrigger -Daily -At 07:00", "$principal = New-ScheduledTaskPrincipal -UserId 'CONTOSO\\gmsa-report$' -LogonType Password, then Register-ScheduledTask -TaskName \"Daily report\" -Action $action -Trigger $trigger -Principal $principal"],
    good: `$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -File C:\\Scripts\\report.ps1"
$trigger = New-ScheduledTaskTrigger -Daily -At 07:00
$principal = New-ScheduledTaskPrincipal -UserId 'CONTOSO\\gmsa-report$' -LogonType Password

Register-ScheduledTask -TaskName "Daily report" -Action $action -Trigger $trigger -Principal $principal`, learn: "For a managed service account, LogonType Password means: Windows fetches the password from the directory itself. You never see it. A task that runs as you stops on the day you change your password or leave." }
];
// Runs a script on two fresh companies. Returns "" when both are right, else what is wrong.
window.GAME.tryScript = (t, code) => {
  for (const n of [0, 1]) {
    const w = t.world(n), full = code + (t.after ? "\n" + t.after(n, t) : ""), where = n ? "It works for the first company, but not for the second. " : ""; let r = window.PSH.run(full, w);
    if (r.stopped) return where + "The script stopped: " + r.text.split("\n").slice(-2).join(" ");
    if (t.twice) { const q = window.PSH.run(full, w); if (q.errors) r = q; }
    const m = t.check(w, r, n, t, code); if (m) return where + m;
  }
  return "";
};
return { basics, auto };
})();
