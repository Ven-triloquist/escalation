// The first contact with PowerShell and Linux: guided tasks, one small thing at a time (guide.js). cmd has its own in cmdjobs.js.
// Every hint starts with a command that does it, then maybe four spaces and an explanation. tools/test-guide.mjs types them all.
{
"use strict";
const { ran, task, both, wrote } = GUIDE, G = window.GAME, low = s => String(s).toLowerCase();
const has = re => (b, l, o) => re.test(o), used = (re, out) => (b, l, o, e) => re.test(l) && !e && (!out || out.test(o));

/* ---------- PowerShell ---------- */
const U = (Name, SamAccountName, Department, x) => ({ _t: "user", Name, SamAccountName, Department, Enabled: true, LockedOut: false, days: 2, ...x });
const folk = () => [U("Maria Jansen", "mjansen", "Finance"), U("Pieter de Wit", "pdewit", "Sales"), U("Tom Meijer", "tmeijer", "IT", { LockedOut: true }), U("Lotte Visser", "lvisser", "Sales", { LockedOut: true }), U("Finn de Jong", "fdejong", "Sales", { days: 0 }), U("Mila Hendriks", "mhendriks", "Sales", { days: 0 })];
const S = (Name, DisplayName, Status) => ({ Name, DisplayName, Status, StartType: "Automatic" }), svcs = () => [S("Spooler", "Print Spooler", "Stopped"), S("W32Time", "Windows Time", "Running"), S("WinDefend", "Microsoft Defender Antivirus", "Running"), S("wuauserv", "Windows Update", "Stopped")];
const ps = s => () => task({ mode: "ps", ...s }), svc = (b, n) => b.st.services.find(x => x.Name === n), on = (b, n) => svc(b, n).Status === "Running";

const ask = ps({ title: "Ask and read", state: () => ({ services: svcs() }),
  brief: "PowerShell is the newer black window of Windows. The commands are longer than in cmd, but you can read them like a sentence. The printer in Sales doesn't print. Let's look.",
  why: "Get looks, Start and Stop change. If you can read the first word, you know whether a command is safe.",
  steps: [
    ["Every command is a verb, a dash and a noun. Try one: Get-Date", used(/^get-date\s*$/i), "Get-Date", "Get means: show me. A command with Get never changes anything."],
    ["Windows has programs that run in the background: services. Show them: Get-Service", used(/^get-service\s*$/i), "Get-Service", "A table. The words at the top are the columns: Status, Name and DisplayName. Remember those, you'll use them."],
    ["Ask about one of them, the service for printing: Get-Service Spooler", used(/^get-service\s+(-name\s+)?spooler/i, /Stopped/), "Get-Service Spooler", "Stopped. That's why nothing prints."],
    ["Make a mistake on purpose: Get-Servce", (b, l, o, e) => /not recognized/.test(e), "Get-Servce", "Red text looks worse than it is. Read the first line: it doesn't know this name. A typing mistake."],
    ["Don't know the right command? Search with a star: Get-Command *service*", used(/^(get-command|gcm)\s+(-name\s+)?\S*service/i), "Get-Command *service*", "Five commands with service in the name. Look at the verbs: one looks, the others change."],
    ["How does Start-Service work? Get-Help Start-Service", used(/^(get-help|help|man)\s+start-service/i), "Get-Help Start-Service", "Between [ ] stands what you may leave out. In real life, add -Examples: that's the quickest way to learn."],
    ["Start the service.", b => on(b, "Spooler"), "Start-Service Spooler", "No message means: it worked. That's the same as in cmd."],
    ["Never believe it, look. Is it running now?", used(/^\(?\s*get-service\s*($|.*spooler)/i, /Running/), "Get-Service Spooler", "Running. Look, change, look again: that's how every admin works."]
  ] });

const pipe = ps({ title: "The pipe: less, and in order", state: () => ({ services: svcs() }),
  brief: "A long table doesn't help anybody. With the sign | you hand the table to a next command, which sorts it or leaves things out.",
  why: "Get, filter, sort, choose. Nearly every line you'll ever write in PowerShell has this shape.",
  steps: [
    ["What's running on this PC? Get-Process", used(/^(get-process|ps)\s*$/i), "Get-Process", "A process is a program that runs. CPU says how many seconds it has kept the processor busy."],
    ["Hand that to the next command: Get-Process | Sort-Object CPU", used(/^get-process\s*\|\s*sort(-object)?\s+(-property\s+)?cpu\s*$/i), "Get-Process | Sort-Object CPU", "The | is called a pipe. Sort-Object sorts by the column you name. The biggest is at the bottom now."],
    ["The biggest on top is handier. Add -Descending", used(/^get-process\s*\|\s*sort(-object)?\s.*-desc/i), "Get-Process | Sort-Object CPU -Descending", "A word with a dash in front is an extra instruction. The ↑ key brings back your last line, so you only add to it."],
    ["Only the first two, please. Add another pipe: | Select-Object -First 2", used(/\|\s*select(-object)?\s+-first\s+2/i), "Get-Process | Sort-Object CPU -Descending | Select-Object -First 2", "Three commands in a row. Each one gets what the one before it made."],
    ["Now leave things out. Show only what's stopped: Get-Service | Where-Object Status -eq Stopped", (b, l, o, e) => /where/i.test(l) && !e && /Spooler/.test(o) && !/W32Time/.test(o), "Get-Service | Where-Object Status -eq Stopped", "Where-Object asks a question for each row: is Status equal to Stopped? Only yes comes through. -eq means equal."],
    ["The same with a number. Which processes used more than 10 seconds? -gt means greater than.", (b, l, o, e) => /where/i.test(l) && !e && /chrome/.test(o) && /svchost/.test(o) && !/lsass/.test(o), "Get-Process | Where-Object CPU -gt 10", "And -lt is less than, -ne is not equal, -like is for a name with a star."],
    ["Only two columns: Get-Service | Select-Object Name, Status", used(/^get-service.*\|\s*select(-object)?\s+(-property\s+)?name\s*,\s*status/i), "Get-Service | Select-Object Name, Status", "Select-Object chooses columns. With -First it chose rows. Same command, two uses."],
    ["How many services are there? Get-Service | Measure-Object", used(/\|\s*measure(-object)?/i, /Count\s*:\s*4/), "Get-Service | Measure-Object", "Count: 4. Counting before and after a change tells you whether you did what you meant."]
  ] });

const people = ps({ title: "People: first look, then change", state: () => ({ users: folk(), groups: { "Sales-Users": ["pdewit", "lvisser"] }, files: [{ FullName: "C:\\Temp\\new.csv", text: "Name,Logon\nFinn de Jong,fdejong\nMila Hendriks,mhendriks" }] }),
  brief: "The accounts of a company stand in Active Directory: one big list of everyone. Two people are locked out, and two new colleagues need access. One thing at a time.",
  why: "Look, try with -WhatIf, do it, look again. With this habit you can safely change six hundred accounts.",
  steps: [
    ["Show everyone: Get-ADUser -Filter *", used(/^get-aduser\s+-filter\s+['"]?\*/i), "Get-ADUser -Filter *", "The star means: all of them. SamAccountName is the short name people sign in with."],
    ["And one person: Get-ADUser mjansen", used(/^get-aduser\s+(-identity\s+)?mjansen/i), "Get-ADUser mjansen", "You use the short name for that, not Maria Jansen."],
    ["Who is locked out after too many wrong passwords? Search-ADAccount -LockedOut", used(/^search-adaccount\s+-lockedout\s*$/i), "Search-ADAccount -LockedOut", "Two people: Tom and Lotte."],
    ["Unlock-ADAccount unlocks someone. First only try it: Search-ADAccount -LockedOut | Unlock-ADAccount -WhatIf", (b, l, o) => /what if/i.test(o) && /unlock/i.test(l), "Search-ADAccount -LockedOut | Unlock-ADAccount -WhatIf", "What if: it says what it would do, and does nothing. Each target is written as the full address of an account in the directory: CN=Tom Meijer,OU=IT,... means the account Tom Meijer, in the folder IT, in contoso.local. Are those the right two? Then you can go on.", b => b.st.users.some(u => u.LockedOut) ? "" : (b.st.users.filter(u => /tmeijer|lvisser/.test(u.SamAccountName)).forEach(u => { u.LockedOut = true; }), "That was for real already. The lab locked them again, so you can try it first with -WhatIf at the end.")],
    ["Now for real. The same line, without -WhatIf.", b => !b.st.users.some(u => u.LockedOut), "Search-ADAccount -LockedOut | Unlock-ADAccount", "Two people unlocked with one line. With two hundred it's the same line."],
    ["New colleagues come as a list in a file. Look at it: Import-Csv C:\\Temp\\new.csv", used(/^(import-csv|ipcsv)\s+\S*new\.csv['"]?\s*$/i), "Import-Csv C:\\Temp\\new.csv", "A csv is a table in a text file. The columns here are Name and Logon."],
    ["Do something for each row: Import-Csv C:\\Temp\\new.csv | ForEach-Object { $_.Logon }", (b, l, o, e) => !e && /\$_\.logon/i.test(l) && /^\s*fdejong\s+mhendriks\s*$/i.test(o), "Import-Csv C:\\Temp\\new.csv | ForEach-Object { $_.Logon }", "$_ means: this one, the row you're at. $_.Logon is what stands in its column Logon."],
    ["Who is in the group Sales-Users now? Get-ADGroupMember Sales-Users", used(/^get-adgroupmember\s+(-identity\s+)?['"]?sales-users/i), "Get-ADGroupMember Sales-Users", "Two people. A group gives access, for example to the folder of Sales."],
    ["Put it together. Between { } comes: Add-ADGroupMember Sales-Users -Members $_.Logon", b => ["fdejong", "mhendriks"].every(n => b.st.groups["Sales-Users"].includes(n)), "Import-Csv C:\\Temp\\new.csv | ForEach-Object { Add-ADGroupMember Sales-Users -Members $_.Logon }", "A file, a pipe, and a command for each row. That saves an afternoon of clicking."],
    ["And look once more.", used(/^get-adgroupmember\s+(-identity\s+)?['"]?sales-users/i, /Finn/), "Get-ADGroupMember Sales-Users", "Four people. Done, and you've seen it with your own eyes."]
  ] });

const inside = ps({ title: "Look inside an object", state: () => ({ services: svcs(), computers: { FS01: { online: true, services: svcs(), disks: [["C:", 3, 60 * 1024 ** 3, 120 * 1024 ** 3], ["D:", 3, 100 * 1024 ** 3, 2000 * 1024 ** 3]] } } }),
  brief: "In a script you don't need the whole table, but one value from it. How do you get it out? You practise that here, before you write whole scripts.",
  why: "$thing.Property is the key to everything. A script is that, with a loop and an if around it.",
  steps: [
    ["Put a service in a variable: $s = Get-Service W32Time", (b, l, o, e) => !e && /^\$s\s*=\s*get-service.*w32time/i.test(l), "$s = Get-Service W32Time", "Nothing on the screen: it went into the box $s.", (b, l) => /get-service/i.test(l) ? "Nearly. Take the service W32Time, and put it in the box $s." : ""],
    ["Look in the box: $s", used(/^\$s\s*$/i, /W32Time/), "$s", "There it is, with all its columns."],
    ["Only one value: $s.Status", used(/^\$s\.status\s*$/i), "$s.Status", "A dot, and the name of the column. In PowerShell that's called a property."],
    ["Which properties are there? $s | Get-Member", used(/\|\s*(get-member|gm)\b/i), "$s | Get-Member", "The list has names that aren't in the normal table, such as StartType."],
    ["Now the disks of the server FS01. Put them in a box: $disks = Get-CimInstance Win32_LogicalDisk -ComputerName FS01", (b, l, o, e) => !e && /^\$disks\s*=\s*(get-(ciminstance|wmiobject)|gcim|gwmi)\s.*fs01/i.test(l), "$disks = Get-CimInstance Win32_LogicalDisk -ComputerName FS01", "Get-CimInstance asks for facts about a computer. Win32_LogicalDisk is the odd name for its disks.", (b, l, o, e) => !e && /win32_logicaldisk/i.test(l) ? "Those are the disks of this PC, or they're not in the box $disks. You want the disks of the server: add -ComputerName FS01." : ""],
    ["Look at them: $disks", used(/^\$disks\s*$/i), "$disks", "Two disks. FreeSpace and Size are in bytes, so the numbers are huge."],
    ["A loop goes through them. Show each name: foreach ($d in $disks) { $d.DeviceID }", (b, l, o, e) => !e && /^foreach|foreach-object|\|\s*%/i.test(l) && /C:\s+D:/.test(o) && !/FreeSpace/.test(o), "foreach ($d in $disks) { $d.DeviceID }", "First round: $d is disk C:. Second round: D:"],
    ["Calculate with it. How many GB are free? foreach ($d in $disks) { $d.FreeSpace / 1GB }", (b, l, o, e) => !e && /^\s*60\s+100\s*$/.test(o), "foreach ($d in $disks) { $d.FreeSpace / 1GB }", "60 and 100. PowerShell knows what 1GB is."],
    ["In a text, a property needs $( ) around it: foreach ($d in $disks) { \"Disk $($d.DeviceID) is here\" }", (b, l, o, e) => !e && /Disk C: is here/i.test(o), "foreach ($d in $disks) { \"Disk $($d.DeviceID) is here\" }", "Without $( ), PowerShell fills in the whole object and then writes .DeviceID behind it. Everybody makes that mistake once."],
    ["Last step, an if in the loop. Show only the disk with less than a tenth free: foreach ($d in $disks) { if ($d.FreeSpace / $d.Size -lt 0.1) { $d.DeviceID } }", (b, l, o, e) => !e && /\bif\b|where/i.test(l) && /D:/.test(o) && !/C:/.test(o), "foreach ($d in $disks) { if ($d.FreeSpace / $d.Size -lt 0.1) { $d.DeviceID } }", "D: has 100 of 2000 GB free, that's 0.05. You've just written the heart of a real script."]
  ] });

const report = ps({ title: "Make a report", state: () => ({ users: folk(), dirs: ["C:\\Reports"], files: [{ FullName: "C:\\Logs\\new.log", Length: 4000, date: new Date(Date.now() - 2 * 864e5) }, { FullName: "C:\\Logs\\old.log", Length: 9000, date: new Date(Date.now() - 60 * 864e5) }] }),
  brief: "The boss wants a list of all people, in a file that opens in Excel. And the old logs may go. You build both lines piece by piece.",
  why: "Build a long line piece by piece, and look at every piece. Then a mistake is always in the last bit you added.",
  steps: [
    ["Start with everyone. Department only comes along if you ask for it: Get-ADUser -Filter * -Properties Department", used(/^get-aduser\s.*-prop\w*\s+\S*department/i), "Get-ADUser -Filter * -Properties Department", "Active Directory gives a few standard columns. You ask for the others with -Properties."],
    ["Choose the columns. Add: | Select-Object Name, Department", used(/\|\s*select(-object)?\s+.*name\s*,\s*department/i, /Finance/), "Get-ADUser -Filter * -Properties Department | Select-Object Name, Department", "Now it's a clean list."],
    ["Sort it by department. Add: | Sort-Object Department", used(/\|\s*sort(-object)?\s+(-property\s+)?department/i), "Get-ADUser -Filter * -Properties Department | Select-Object Name, Department | Sort-Object Department", "Finance on top, then IT and Sales."],
    ["Send it to a file. Add: | Export-Csv C:\\Reports\\people.csv -NoTypeInformation", b => (b.st.files || []).some(f => /reports\\people\.csv$/i.test(f.FullName) && /Finance/.test(f.text || "")), "Get-ADUser -Filter * -Properties Department | Select-Object Name, Department | Sort-Object Department | Export-Csv C:\\Reports\\people.csv -NoTypeInformation", "-NoTypeInformation leaves out a strange first line that Excel doesn't like."],
    ["Is the file there? Test-Path C:\\Reports\\people.csv", used(/^test-path\s/i, /True/), "Test-Path C:\\Reports\\people.csv", "True. In a script you use this in an if: does the file exist?"],
    ["Now the logs. Put a date in a box, 30 days ago: $limit = (Get-Date).AddDays(-30)", (b, l, o, e) => !e && /^\$limit\s*=.*adddays\(\s*-30/i.test(l), "$limit = (Get-Date).AddDays(-30)", "Today, minus thirty days. The brackets make PowerShell do Get-Date first."],
    ["Which logs are older? Get-ChildItem C:\\Logs | Where-Object LastWriteTime -lt $limit", (b, l, o, e) => !e && /where/i.test(l) && /old\.log/.test(o) && !/new\.log/.test(o), "Get-ChildItem C:\\Logs | Where-Object LastWriteTime -lt $limit", "Get-ChildItem is the dir of PowerShell. For a date, less than means: earlier."],
    ["Try to delete it, but don't do it yet: add | Remove-Item -WhatIf", (b, l, o) => /what if/i.test(o) && /remove-item|\|\s*(del|rm)\b/i.test(l), "Get-ChildItem C:\\Logs | Where-Object LastWriteTime -lt $limit | Remove-Item -WhatIf", "Only old.log. This is the habit that saves you, because deleted here is really gone.", b => (b.st.files || []).some(f => /old\.log$/i.test(f.FullName)) ? "" : (b.st.files.push({ FullName: "C:\\Logs\\old.log", Name: "old.log", Length: 9000, date: new Date(Date.now() - 60 * 864e5) }), "It's gone already. The lab put old.log back, so you can try it first with -WhatIf.")],
    ["And now for real.", b => { const f = (b.st.files || []).map(x => low(x.FullName)); return !f.includes("c:\\logs\\old.log") && f.includes("c:\\logs\\new.log"); }, "Get-ChildItem C:\\Logs | Where-Object LastWriteTime -lt $limit | Remove-Item", "Two lines that save somebody half an hour every week. In the next job you put them in a script."]
  ] });

const remote = ps({ title: "Faults, and other servers", state: () => ({ dirs: ["C:\\Data"], computers: { PRINT01: { online: true, services: svcs() }, PRINT02: { online: false, services: svcs() } } }),
  brief: "A script that runs at night has nobody next to it. It has to notice for itself that something fails, also on another server. You try that out in small steps.",
  why: "Expect that something fails, and decide beforehand what should happen then.",
  steps: [
    ["Ask for a file that isn't there: Get-Item C:\\Data\\nope.txt", (b, l, o, e) => /get-item|gi\b/i.test(l) && /cannot find path/i.test(e), "Get-Item C:\\Data\\nope.txt", "Red text. In a script this error is shown, and then it simply goes on with the next line."],
    ["Catch the fault: try { Get-Item C:\\Data\\nope.txt } catch { \"Not found\" }", (b, l, o, e) => /^try\b/i.test(l) && /catch/i.test(l) && !!e && !/stop/i.test(l), "try { Get-Item C:\\Data\\nope.txt } catch { \"Not found\" }", "Still red, and no Not found. This error doesn't stop the command, so catch never hears about it.", (b, l) => /^try\b/i.test(l) && /stop/i.test(l) ? "You're one step ahead. Leave -ErrorAction Stop away first, and look at what happens then." : ""],
    ["Turn it into an error that stops. Behind the file name comes: -ErrorAction Stop", (b, l, o, e) => !e && /stop/i.test(l) && /not found/i.test(o), "try { Get-Item C:\\Data\\nope.txt -ErrorAction Stop } catch { \"Not found\" }", "Now catch does its work. Without -ErrorAction Stop, a script happily says that all is well."],
    ["What went wrong is in $_. Show it: put \"Failed: $_\" in the catch.", (b, l, o, e) => !e && /failed: .*path/i.test(o), "try { Get-Item C:\\Data\\nope.txt -ErrorAction Stop } catch { \"Failed: $_\" }", "In a catch, $_ is the fault itself. Write it in a log, and you'll know in the morning."],
    ["Another server. Is it on? Test-Connection PRINT01 -Count 1 -Quiet", used(/^test-connection\s.*print01.*-quiet/i, /True/), "Test-Connection PRINT01 -Count 1 -Quiet", "-Quiet makes it True or False: just what an if needs."],
    ["And PRINT02?", used(/^test-connection\s.*print02/i, /False/), "Test-Connection PRINT02 -Count 1 -Quiet", "False. A script should skip this one, and say so."],
    ["Run something on the other server: Invoke-Command -ComputerName PRINT01 { Get-Service Spooler }", used(/^(invoke-command|icm)\s.*print01.*get-service/i, /Stopped/), "Invoke-Command -ComputerName PRINT01 { Get-Service Spooler }", "What stands between { } runs over there, not here. The answer comes back to you."],
    ["Start it on that server.", b => b.st.computers.PRINT01.services.find(x => x.Name === "Spooler").Status === "Running", "Invoke-Command -ComputerName PRINT01 { Start-Service Spooler }", "You never left your chair."]
  ] });

const B = "cbdc14ab-d96c-4c30-b9f4-6ada7cdc1d46", mg = () => [["Maria Jansen", "NL", [B]], ["Omar Aziz", "", []], ["Finn de Jong", "NL", []]].map(([DisplayName, UsageLocation, lic], i) => ({ DisplayName, Id: `0a1b2c3${i}-1111-4222-8333-44445555666${i}`, UserPrincipalName: low(DisplayName[0] + DisplayName.split(" ").pop()) + "@contoso.com", UsageLocation, UserType: "Member", enabled: true, lic }));
const cloud = ps({ title: "Microsoft 365, and a timed task", state: () => ({ mg: mg(), skus: [{ n: "SPB", id: B, max: 25 }], files: [{ FullName: "C:\\Scripts\\report.ps1", text: "Get-Date" }], tasks: [] }),
  brief: "Microsoft 365 has commands of its own. They all have Mg in the name, from Microsoft Graph. Omar needs a licence. And after that, a script has to start by itself.",
  why: "Long names, but the same shape: get it, put it in a box, use it.",
  steps: [
    ["First sign in, and say what you need: Connect-MgGraph -Scopes User.ReadWrite.All, Organization.Read.All", b => b.st.graph && ["User.ReadWrite.All", "Organization.Read.All"].every(x => (b.st.scopes || []).some(y => low(y) === low(x))), "Connect-MgGraph -Scopes User.ReadWrite.All, Organization.Read.All", "A scope is a right that you ask for. The first is for changing people, the second for reading which licences the company has. Ask for no more than you need.", b => b.st.graph ? "You're in, but without the rights you need. Behind -Scopes come two names, with a comma between them." : ""],
    ["Who is there? Get-MgUser -All", used(/^get-mguser\s+-all/i), "Get-MgUser -All", "Three people. Most columns stay empty until you ask for them."],
    ["Ask for one more, and show only two: Get-MgUser -All -Property DisplayName, UsageLocation | Select-Object DisplayName, UsageLocation", used(/^get-mguser\s.*-(property|select)\s.*usagelocation.*\|.*usagelocation/i), "Get-MgUser -All -Property DisplayName, UsageLocation | Select-Object DisplayName, UsageLocation", "Omar has no location. Without one, Microsoft doesn't give a licence. The rules differ per country.", (b, l, o, e) => !e && /^get-mguser/i.test(l) && /usagelocation/i.test(l) ? /-property/i.test(l.split("|")[0]) ? "It came along, but the table doesn't show it. Add at the end: | Select-Object DisplayName, UsageLocation" : "UsageLocation is empty: Microsoft only sends it when you ask for it. Before the | goes: -Property DisplayName, UsageLocation" : ""],
    ["Put his address in a box: $omar = \"oaziz@contoso.com\"", (b, l, o, e) => !e && /^\$omar\s*=\s*['"]oaziz@contoso\.com/i.test(l), "$omar = \"oaziz@contoso.com\"", "Shorter to type, and no typing mistakes later."],
    ["Give him a location: Update-MgUser -UserId $omar -UsageLocation NL", b => b.st.mg[1].UsageLocation === "NL", "Update-MgUser -UserId $omar -UsageLocation NL", "NL is the Netherlands. Use the code of the country where somebody works."],
    ["Which licence do we have? $sku = Get-MgSubscribedSku", (b, l, o, e) => !e && /^\$sku\s*=\s*get-mgsubscribedsku/i.test(l), "$sku = Get-MgSubscribedSku", "Sku is the word for a product you can buy. SPB is Business Premium."],
    ["A name with a value goes in @{ }. Make one: $licence = @{ SkuId = $sku.SkuId }", (b, l, o, e) => !e && /^\$licen[cs]e\s*=\s*@\{\s*skuid\s*=/i.test(l), "$licence = @{ SkuId = $sku.SkuId }", "@{ } is a small list of names and values. Many cloud commands want their settings that way."],
    ["Give it: Set-MgUserLicense -UserId $omar -AddLicenses $licence -RemoveLicenses @()", b => b.st.mg[1].lic.includes(B), "Set-MgUserLicense -UserId $omar -AddLicenses $licence -RemoveLicenses @()", "@() is an empty list: nothing to take away. This command always wants both."],
    ["Now the timed task. What should start? $action = New-ScheduledTaskAction -Execute powershell.exe -Argument \"-File C:\\Scripts\\report.ps1\"", (b, l, o, e) => !e && /^\$action\s*=\s*new-scheduledtaskaction\b/i.test(l), "$action = New-ScheduledTaskAction -Execute powershell.exe -Argument \"-File C:\\Scripts\\report.ps1\"", "That's the what."],
    ["When? $trigger = New-ScheduledTaskTrigger -Daily -At 07:00", (b, l, o, e) => !e && /^\$trigger\s*=\s*new-scheduledtasktrigger\b/i.test(l), "$trigger = New-ScheduledTaskTrigger -Daily -At 07:00", "That's the when."],
    ["Who runs it? $principal = New-ScheduledTaskPrincipal -UserId 'CONTOSO\\gmsa-report$' -LogonType Password", (b, l, o, e) => !e && /^\$principal\s*=\s*new-scheduledtaskprincipal\b/i.test(l) && /(['"])contoso\\gmsa-report\$\1/i.test(l) && /-logontype\s+password\b/i.test(l), "$principal = New-ScheduledTaskPrincipal -UserId 'CONTOSO\\gmsa-report$' -LogonType Password", "A managed service account: not a person. -LogonType Password means: Windows gets its password itself, nobody types it."],
    ["Put them together: Register-ScheduledTask -TaskName \"Report\" -Action $action -Trigger $trigger -Principal $principal", b => (b.st.tasks || []).some(t => /gmsa-report/i.test(t.user || "")), "Register-ScheduledTask -TaskName \"Report\" -Action $action -Trigger $trigger -Principal $principal", "Every morning at seven, as the service account, also when nobody is signed in."]
  ] });

/* ---------- before the job Command Prompt ---------- */
const KIM = "C:\\Users\\kim", DOC = KIM + "\\Documents", pc = s => () => task({ pc: true, files: {}, user: "kim", host: "PC-KIM", ...s }), txt = (b, n) => (b.f.get(low(KIM + "\\" + n)) || { t: "" }).t;
const search = pc({ title: "Warm-up: search inside files", files: { [DOC + "\\shopping.txt"]: "Coffee for the office\nMilk\nPaper cups\n", [DOC + "\\meeting.txt"]: "Room 2 at 10:00\nBring coffee and cake\n", [DOC + "\\Old\\hotel.txt"]: "Blue Bay Hotel, 30 screens\nCoffee machine is broken\n", [DOC + "\\Old\\bay.txt"]: "The bay is blue today\n" },
  brief: "dir searches in the names of files. findstr looks inside them. You start with one file and end with all folders.",
  why: "One file, all files, all folders, only the names. You add one thing each time.",
  steps: [
    ["Go to Documents, because the files are there: cd Documents", b => low(b.cwd) === low(DOC), "cd Documents", "Now you don't have to type the whole path."],
    ["Which line has the word Coffee? findstr Coffee shopping.txt", (b, l, o, e) => !e && /^findstr\s.*shopping\.txt/i.test(l) && /Coffee/.test(l) && /Coffee/.test(o), "findstr Coffee shopping.txt", "First what you look for, then where. You only see the lines that have it."],
    ["Now in every text file here: findstr Coffee *.txt", (b, l, o, e) => !e && /^findstr\s+"?Coffee"?\s+\*/i.test(l) && /Coffee/.test(l), "findstr Coffee *.txt", "Only shopping.txt. In meeting.txt it's written with a small c, and findstr is strict about that."],
    ["Let it ignore capitals: add /i", (b, l, o, e) => !e && /\/i/i.test(l) && /meeting\.txt/i.test(o), "findstr /i Coffee *.txt", "Two files. In front of each line stands the name of the file."],
    ["Look in the folders below as well: add /s", (b, l, o, e) => !e && /\/s/i.test(l) && /hotel\.txt/i.test(o), "findstr /s /i Coffee *.txt", "/s is for subfolders, just as with dir."],
    ["Only the names, please: add /m", (b, l, o, e) => !e && /\/m/i.test(l) && /hotel\.txt/i.test(o) && !/broken/i.test(o), "findstr /s /i /m Coffee *.txt", "A list of files. Handy when there are hundreds of lines."],
    ["Two words that belong together need /c: and quotes: findstr /s /i /c:\"blue bay\" *.txt", (b, l, o, e) => !e && /\/c:"/i.test(l) && /hotel\.txt/i.test(o) && !/today/.test(o), "findstr /s /i /c:\"blue bay\" *.txt", "Without /c: it finds every line with blue or bay, so bay.txt too."],
    ["Save the result in a file: put > found.txt behind it", b => /hotel\.txt/i.test(txt(b, "Documents\\found.txt")), "findstr /s /i /c:\"blue bay\" *.txt > found.txt", "Nothing on the screen: it went into found.txt."],
    ["Look what's in it.", ran(/^(type|more)\s+\S*found\.txt/i), "type found.txt", "This you can mail to somebody."]
  ] });
const close = pc({ title: "Warm-up: programs, drives and accounts", nets: {}, shares: ["\\\\FS02\\photos"], hosts: { fs02: "10.4.0.21" }, files: { "\\\\FS02\\photos\\summer.jpg": "photo\n" }, users: { ada: {}, itadmin: {} }, admins: ["itadmin"], procs: [{ n: "System", pid: 4, mem: 140, sys: true }, { n: "explorer.exe", pid: 5320, mem: 141200, t: "Desktop" }, { n: "WINWORD.EXE", pid: 6420, mem: 151200, t: "Letter - Word" }, { n: "notepad.exe", pid: 4410, mem: 9000, t: "list.txt - Notepad", hang: true }],
  brief: "Three things a helpdesk does every week: close a program that hangs, connect a network drive, and look at the accounts on a PC.",
  why: "tasklist, net use, net user: without anything behind it, each of them only shows. So start with that.",
  steps: [
    ["What's running? tasklist", ran(/^tasklist\s*$/i), "tasklist", "Every program has a number: the PID. Two programs can have the same name, but never the same number."],
    ["Which one hangs? Add /v: tasklist /v", ran(/^tasklist\s.*\/v/i), "tasklist /v", "notepad.exe says Not Responding. On the right you see which window it is."],
    ["Ask it to close, with its number: taskkill /pid 4410", (b, l, o, e) => /^taskkill\s/i.test(l) && /4410|notepad/i.test(l) && !e, "taskkill /pid 4410", "Windows sent the question. But did the program listen?"],
    ["Look again. Is it gone? If not, add /f, for force: taskkill /pid 4410 /f", b => !b.procs.some(p => p.pid === 4410), "taskkill /pid 4410 /f", "Closed. With /f everything that isn't saved is lost, so ask first, without /f."],
    ["Network drives. What's connected? net use", ran(/^net\s+use\s*$/i), "net use", "Nothing yet. A network drive is a letter, such as P:, for a folder on a server."],
    ["Connect the photos: net use P: \\\\FS02\\photos", b => !!b.nets["p:"], "net use P: \\\\FS02\\photos", "\\\\ and then the server, and after that the name of the shared folder."],
    ["Look what's on it: dir P:", ran(/^dir\s+p:/i), "dir P:", "It feels like a disk in this PC, but it's on the server."],
    ["Disconnect it: net use P: /delete", b => !b.nets["p:"], "net use P: /delete", "Only the letter is gone. The photos are still on the server."],
    ["Who has an account on this PC? net user", ran(/^net\s+user\s*$/i), "net user", "These are local accounts: they only exist on this PC, not in the whole company."],
    ["Look at one: net user ada", ran(/^net\s+user\s+ada\s*$/i), "net user ada", "Active, and only in the group Users. So Ada isn't an administrator."],
    ["Who is an administrator? net localgroup administrators", ran(/^net\s+localgroup\s+administrators\s*$/i), "net localgroup administrators", "The fewer names here, the better."],
    ["Changing an account needs more rights. Tap Run as administrator above the window. Then: net user ada /active:no", b => b.users.ada && !b.users.ada.on, "net user ada /active:no    First tap Run as administrator.", "Ada can't sign in now, but the files are still there.", (b, l) => /^net\s+user\s+ada\s.*active/i.test(l) && !b.admin ? "Access is denied, because this is the normal window. Tap Run as administrator first." : ""],
    ["Switch it on again.", b => b.users.ada && b.users.ada.on, "net user ada /active:yes", "Every change you just made can be turned back. That's a good habit too."]
  ] });
const edit = (todo, hint, why, res, miss, fill, text = b => txt(b, "hello.bat")) => { const [test, wrong] = wrote(text, res, miss, fill); return [[todo, test, hint, why, wrong]]; }; // a step with the editor
const bat1 = pc({ title: "Warm-up: your first batch file", 
  brief: "A batch file is a text file with commands in it. You start it by typing its name. You make one that says hello, and improve it twice.",
  why: "Start small, run it, add one thing, run it again. The big ones are made the same way.",
  steps: [
    ...edit("Make a file: `notepad hello.bat`. Type one line in it: `echo Hello`. Then tap Save.", "notepad hello.bat    In it: echo Hello. Then Save.", "The end .bat tells Windows: there are commands in here.", [/^\s*@?echo\s+hello\b/im], "There's no line echo Hello in hello.bat yet.", "echo Hello\n"),
    ["Start it: hello.bat", (b, l, o) => /^"?(\.\\)?hello(\.bat)?"?\s*$/i.test(l) && /(^|\n)hello\s*$/i.test(o), "hello.bat", "You see the command, and below it what it does. Windows shows every line it runs.", b => /echo/i.test(txt(b, "hello.bat")) ? "" : "There's no echo Hello in hello.bat yet. Open it with notepad hello.bat, type the line, and tap Save."],
    ...edit("You only want the result. Open it again with `notepad hello.bat`, and put this line on top: `@echo off`. Save it.", "notepad hello.bat    Put @echo off above the line that's there. Then Save.", "echo off means: don't show the commands. The @ hides that line itself too.", [/^\s*@echo\s+off\s*$/im, /^\s*@echo\s+off\s*\n[^]*echo\s+hello/i], "hello.bat should have two lines now: @echo off, and below it echo Hello.", "@echo off\necho Hello\n"),
    ["Start it again.", (b, l, o) => /^"?(\.\\)?hello(\.bat)?"?/i.test(l) && /^\s*hello\s*$/i.test(o), "hello.bat", "Much better. Nearly every batch file starts with @echo off.", b => /@echo off/i.test(txt(b, "hello.bat")) ? "" : "@echo off isn't in the file yet. Open it with notepad hello.bat, and put it on the first line."],
    ...edit("Let it say a name. Open it again, and change the last line to: `echo Hello %1`. Save it.", "notepad hello.bat    The last line becomes: echo Hello %1. Then Save.", "%1 is the first word somebody types behind the name of the batch file. If nothing was typed, %1 is empty: if \"%1\"==\"\" echo Give a name checks for that.", [/echo\s+hello\s+"?%1/i], "The line echo Hello %1 isn't in hello.bat yet. Look at the %, and at the number 1.", "@echo off\necho Hello %1\n"),
    ["Start it with a name: hello.bat Ada", (b, l, o) => /^"?(\.\\)?hello(\.bat)?"?\s+\S/i.test(l) && /hello\s+\S/i.test(o), "hello.bat Ada", "Hello Ada. Try another name too, if you like.", b => /%1/.test(txt(b, "hello.bat")) ? "" : "%1 isn't in the file yet. Open it with notepad hello.bat, and change the last line."],
    ["A batch file can look before it acts. Try it here: if exist Documents echo Yes", (b, l, o) => /^if\s+exist\b/i.test(l) && /yes/i.test(o), "if exist Documents echo Yes", "The folder is there, so it does what stands behind it."],
    ["And if it isn't there? if exist Nope (echo Yes) else (echo No)", (b, l, o) => /^if\b.*else/i.test(l) && /^\s*no\s*$/i.test(o), "if exist Nope (echo Yes) else (echo No)", "else means: otherwise. The brackets hold each part together."],
    ["The most useful one. Make a folder only when it isn't there yet: if not exist Backup md Backup", b => b.d.has(low(KIM + "\\Backup")), "if not exist Backup md Backup", "Type it a second time, and nothing goes wrong. That's what you want in a file that runs every day."]
  ] });

/* ---------- Linux ---------- */
const H = "/home/trainee", me = s => () => task({ host: "night01", user: "trainee", home: H, ...s }), adm = s => () => task({ host: "lab01", user: "admin", home: "/home/admin", par: 0, sudo: { admin: "ALL" }, ...s }), at = p => b => b.cwd === p;
const file = (b, p) => b.fs.get(p), again = (p, t) => b => { if (b.fs.has(p)) return ""; b.fs.set(p, t); return `This step needs ${p}, so the lab put it back. Try again.`; };

const walk = me({ title: "Walk around on a Linux server", files: { [H + "/welcome.txt"]: "Good to have you here.\n", [H + "/logs/monday.log"]: "09:00 start\n09:05 all fine\n17:00 stop\n", [H + "/.secret"]: "You found the hidden file.\n", [H + "/logs/night shift.txt"]: "It was quiet.\n", [H + "/-"]: "A strange name.\n" },
  brief: "Most servers in the world run Linux, and have no screen with buttons. You type a command and press Enter. Nothing can break here.",
  why: "pwd, ls, cd, cat. With these four you can find your way on any Linux server.",
  steps: [
    ["Where am I? pwd", used(/^pwd\s*$/), "pwd", "Print working directory: the folder you're in. Linux writes / where Windows writes \\"],
    ["What's here? ls", used(/^ls\s*$/), "ls", "Names only. Capitals count in Linux: Logs and logs are two different things. The file called - is a strange one: you read it near the end."],
    ["Read a file: cat welcome.txt", used(/^cat\s/, /Good to have/), "cat welcome.txt", "cat shows a text file."],
    ["Go into the folder logs: cd logs", at(H + "/logs"), "cd logs", "Look at the line: ~ means your own folder, so you're in ~/logs now."],
    ["Look what's here.", used(/^ls\b/, /monday\.log/), "ls", "One of the names has a space in it."],
    ["For a space you need quotes: cat \"night shift.txt\"", (b, l, o) => /It was quiet/.test(o), "cat \"night shift.txt\"", "Without quotes, Linux looks for two files: night and shift.txt."],
    ["One folder up: cd ..", at(H), "cd ..", "The same as in Windows. Mind the space."],
    ["Names that start with a dot are hidden. Show them too: ls -a", used(/^ls\s+-\w*a/, /\.secret/), "ls -a", "-a for all. An extra letter with a dash is called an option. The . is this folder and .. is the folder above it."],
    ["More about every file: ls -l", used(/^ls\s+-\w*l/), "ls -l", "From left to right: the rights, the owner, the size, the date and the name."],
    ["There's a file that's called only -. A dash looks like an option, so say where it is: cat ./-", (b, l, o) => /A strange name/.test(o), "cat ./-", "The dot means: this folder. ./- is the file - in this folder."],
    ["Which lines in the log have the word fine? grep fine logs/monday.log", (b, l, o) => /^grep\b/.test(l) && /all fine/.test(o) && !/start/.test(o), "grep fine logs/monday.log", "grep only shows the lines with that word. You'll use it every day."]
  ] });

const visits = ["ada", "ben", "kim", "ben", "ada", "ben", "kim", "ben"];
const pipes = me({ title: "Warm-up: the pipe", files: { [H + "/visits.txt"]: visits.join("\n") + "\n", [H + "/app.conf"]: "name=shop\ncolour=blue\ncode=aGVsbG8gdGhlcmUh\n" },
  brief: "One command does one thing. With | you hand the result to the next one. You build one line here, piece by piece.",
  why: "Add one piece, look, add the next. That's how everybody makes those long lines.",
  steps: [
    ["Who came in today? cat visits.txt", used(/^cat\s+\S*visits\.txt\s*$/), "cat visits.txt", "Eight lines, all mixed up. Who came most often?"],
    ["Put equal names together: sort visits.txt", used(/^sort\s+\S*visits\.txt\s*$|visits\.txt\s*\|\s*sort\s*$/), "sort visits.txt", "All of ada, then ben, then kim."],
    ["Hand that to uniq, which keeps one of each: sort visits.txt | uniq", used(/sort.*\|\s*uniq\s*$/), "sort visits.txt | uniq", "uniq only sees equal lines that stand next to each other. So always sort first."],
    ["Let it count: put -c behind uniq", used(/\|\s*uniq\s+-c\s*$/, /4 ben/), "sort visits.txt | uniq -c", "2, 4 and 2. With three names you see it at once, with a thousand you don't."],
    ["Sort by the number: add | sort -n", used(/uniq\s+-c\s*\|\s*sort\s+-n\s*$/), "sort visits.txt | uniq -c | sort -n", "With sort, -n means: by number. The biggest is now at the bottom."],
    ["Only the last line: add | tail -n 1", used(/\|\s*tail\s+(-n\s*)?-?1\s*$/, /^\s*4 ben\s*$/), "sort visits.txt | uniq -c | sort -n | tail -n 1", "With tail, -n means something else: how many lines. -n 1 is only the last one. Ben, four times: one line with four small steps."],
    ["Another one. Find the line with code in app.conf: grep code app.conf", used(/^grep\s+\S*code\S*\s+\S*app\.conf\s*$/), "grep code app.conf", "The line has a name, an = and a value. You only want the value."],
    ["cut takes a piece: grep code app.conf | cut -d= -f2", used(/\|\s*cut\s+-d\s*['"]?=['"]?\s+-f\s*2/), "grep code app.conf | cut -d= -f2", "-d= says: cut at the =. -f2 takes the second piece. Letters and numbers without a meaning, like these, are often base64."],
    ["Turn it back into normal text: add | base64 -d", (b, l, o) => /hello there/.test(o), "grep code app.conf | cut -d= -f2 | base64 -d", "base64 is a way of writing, not a lock. Anyone can turn it back."]
  ] });

const keys = me({ title: "Warm-up: keys, and doing something as someone else", users: { lena: [] }, files: { [H + "/old.txt"]: "one\ntwo\nthree\n", [H + "/new.txt"]: "one\n2\nthree\n", [H + "/id_lena"]: LX.KEY || "-----BEGIN OPENSSH PRIVATE KEY-----\nlab\n-----END OPENSSH PRIVATE KEY-----\n", "/home/lena/hello.txt": "Hello from Lena.\n" }, meta: { [H + "/id_lena"]: { perm: "644" }, "/home/lena": { perm: "700", owner: "lena", group: "lena" }, "/home/lena/hello.txt": { owner: "lena", group: "lena", perm: "600" } }, sudo: { trainee: [{ as: "lena", cmd: "/usr/bin/cat /home/lena/hello.txt" }] },
  brief: "In the next levels you use rights, keys and other people's accounts. First the words, one by one.",
  why: "Rights are three questions: who owns it, who is in the group, and what about everyone else?",
  steps: [
    ["Who are you here? id", used(/^id\s*$/), "id", "Your name, your number and your groups. The administrator of a Linux server is always called root."],
    ["Look at the rights of the key file: ls -l id_lena", used(/^ls\s+-l\s+\S*id_lena/), "ls -l id_lena", "rw-r--r-- are three groups of three: the owner may read and write, the group may read, all others may read too."],
    ["A private key is like the key of your house: nobody else may read it. Make it so: chmod 600 id_lena", b => /^0?600$/.test(b.info(H + "/id_lena").perm), "chmod 600 id_lena", "Read is 4, write is 2, run is 1. So 6 is read and write for you, and twice 0 is nothing for the rest."],
    ["Check it.", used(/^ls\s+-l/, /rw-------/), "ls -l id_lena", "rw------- : only you. SSH, the way to sign in on another server, refuses a key that others can read."],
    ["Try to read Lena's file: cat /home/lena/hello.txt", (b, l, o, e) => /lena/.test(l) && /Permission denied/.test(e), "cat /home/lena/hello.txt", "Permission denied. That's good: it's not yours."],
    ["Maybe you're allowed something as somebody else. Ask: sudo -l", used(/^sudo\s+-l\s*$/), "sudo -l", "sudo runs one command as someone else. This says: you may do exactly one command as lena. NOPASSWD means it doesn't ask for a password. /usr/bin/cat is the full name of cat."],
    ["Do that command: sudo -u lena cat /home/lena/hello.txt", (b, l, o) => /Hello from Lena/.test(o), "sudo -u lena cat /home/lena/hello.txt", "-u says as whom. Without -u it's root."],
    ["What's different between two files? diff old.txt new.txt", (b, l, o) => /^diff\b/.test(l) && /< two/.test(o), "diff old.txt new.txt", "< is from the first file, > from the second. Line 2 was changed."]
  ] });

const serve = adm({ title: "Warm-up: folders, owners and rights", users: { sam: [] }, files: { "/home/admin/key.pub": "ssh-ed25519 AAAAC3Nza sam@laptop\n" },
  brief: "Setting up a server is mostly this: make a folder, put something in it, and decide who may do what. You do each of them once.",
  why: "Make it, give it an owner, set the rights, look. The next task is this, a few times in a row.",
  steps: [
    ["Make a folder: mkdir plans", b => b.dirs.has("/home/admin/plans"), "mkdir plans", "Like md in Windows. No message means: it worked."],
    ["Put a file in it: echo hello > plans/note.txt", b => /hello/i.test(file(b, "/home/admin/plans/note.txt") || ""), "echo hello > plans/note.txt", "> writes the text into a file, and replaces what was in it. >> adds a line."],
    ["Make a copy: cp plans/note.txt plans/copy.txt", (b, l) => /\bcp\b/.test(l) && b.fs.has("/home/admin/plans/note.txt") && b.fs.has("/home/admin/plans/copy.txt"), "cp plans/note.txt plans/copy.txt", "First what you have, then the new one. To rename or move: mv.", again("/home/admin/plans/note.txt", "hello\n")],
    ["Outside your own folder you need sudo. Make a folder for the team: sudo mkdir /srv/team", b => b.dirs.has("/srv/team"), "sudo mkdir /srv/team", "sudo means: do this as root, the administrator."],
    ["Who does it belong to? ls -ld /srv/team", used(/^(sudo\s+)?ls\s+-\w*l\w*\s+\S*\/?srv/), "ls -ld /srv/team", "root root: the owner and the group. The d makes ls show the folder itself, not what's in it."],
    ["Give it to Sam: sudo chown sam:sam /srv/team", b => b.info("/srv/team").owner === "sam", "sudo chown sam:sam /srv/team", "chown means change owner: first the person, then the group."],
    ["Only Sam may look inside: sudo chmod 700 /srv/team", b => /^0?700$/.test(b.info("/srv/team").perm), "sudo chmod 700 /srv/team", "7 is 4 + 2 + 1: read, write and enter. The two zeros are the group and all others."],
    ["Make a group: sudo groupadd project", b => b.groups.has("project"), "sudo groupadd project", "People come and go. The group stays, and so do its rights."],
    ["Put Sam in it: sudo usermod -aG project sam", b => b.users.sam.groups.includes("project"), "sudo usermod -aG project sam", "-a means add. If you forget it, Sam loses all other groups."],
    ["Check it: id sam", used(/^id\s+sam/), "id sam", "There's project. Look after every change."]
  ] });

const timer = adm({ title: "Warm-up: a small script and a timer", files: { "/srv/site/index.html": "<h1>Hello</h1>\n" }, dirs: ["/backup"],
  brief: "A script is a text file with commands. A timer starts it for you. You make a tiny one first.",
  why: "Write it, make it run, try it by hand, then give it to the timer. Always in that order.",
  steps: [
    ["Pack a folder in one file: sudo tar -czf /backup/test.tar.gz /srv/site", b => b.fs.has("/backup/test.tar.gz"), "sudo tar -czf /backup/test.tar.gz /srv/site", "c makes a package, z makes it smaller, f is followed by the name of the file."],
    ["What's in it? tar -tzf /backup/test.tar.gz", used(/^(sudo\s+)?tar\s+-?\w*t/, /index\.html/), "tar -tzf /backup/test.tar.gz", "t for list. A backup you never looked into isn't a backup."],
    ["The date of today: date +%F", used(/^date\s+['"]?\+%F/), "date +%F", "Year, month, day. In a file name this sorts nicely."],
    ["$( ) puts the answer of a command in a text: echo backup-$(date +%F)", (b, l, o) => /\$\(/.test(l) && /backup-\d{4}-\d\d-\d\d/.test(o), "echo backup-$(date +%F)", "So every night gets a file with its own name."],
    ...edit("Now a script. Open an editor: `nano hello.sh`. Type two lines: `#!/bin/bash` and below it: `echo It works`. Then save.", "nano hello.sh    In it two lines: #!/bin/bash and echo It works. Then Save.", "The first line says which program reads it. The rest are commands, one per line.", [/^#!\s*\/(usr\/)?bin\/(env )?bash\s*\n[^]*echo\s+\S/], "hello.sh should have two lines: #!/bin/bash, and below it echo It works.", "#!/bin/bash\necho It works\n", b => file(b, "/home/admin/hello.sh")),
    ["Make it run: chmod +x hello.sh", b => /[1357]/.test(b.info("/home/admin/hello.sh").perm.slice(-3)[0]) && /echo/.test(file(b, "/home/admin/hello.sh") || ""), "chmod +x hello.sh", "x for execute: this file may be started.", b => !b.fs.has("/home/admin/hello.sh") ? "hello.sh isn't there. Open it again with nano hello.sh, type the two lines, and save." : !/echo/.test(file(b, "/home/admin/hello.sh")) ? "hello.sh has no echo line yet. Open it with nano hello.sh, and save after typing." : ""],
    ["Try it by hand: ./hello.sh", (b, l, o, e) => /hello\.sh/.test(l) && !e && /\S/.test(o) && !/^(cat|nano|ls|chmod)/.test(l), "./hello.sh", "./ means: from this folder. Linux doesn't look here by itself."],
    ["Look at the timers of the administrator: sudo crontab -l", (b, l) => /crontab\s+-l/.test(l), "sudo crontab -l", "Nothing yet. A line there has five times and a command: 30 2 * * * is every night at 02:30. You add one with sudo crontab -e, in one of the next tasks."]
  ] });

const files = me({ title: "Warm-up: big files, packed files and rights", files: { [H + "/archive/2024/notes.txt"]: "nothing here\n", [H + "/archive/2025/scan.txt"]: "The first line of the big file.\nmore scan data\n", [H + "/archive/2025/small.txt"]: "small\n", [H + "/logs/old.log.gz"]: LX.GZ + "09:00 start\n09:12 ERROR disk full\n09:30 stop\n", [H + "/box.tar.gz"]: LX.TAR + JSON.stringify({ "box/": null, "box/note.txt": "A note in a box.\n" }), [H + "/hi.sh"]: "#!/bin/bash\necho Hi, it runs.\n" }, meta: { [H + "/archive/2025/scan.txt"]: { size: 9437184 }, [H + "/hi.sh"]: { perm: "644" } },
  brief: "Three more things the levels ask: find a big file, read a packed one, and give a script the right to run. Each once, step by step.",
  why: "find looks for you, zcat and tar open packed files, and chmod gives the rights. You'll need all three in the next levels.",
  steps: [
    ["Find the files bigger than 5 MB: find archive -size +5M", used(/^find\b.*-size\s+\+/, /scan\.txt/), "find archive -size +5M", "+5M means more than 5 MB. -5M would be less."],
    ["Read only its first line: head -n 1 archive/2025/scan.txt", used(/^head\b/, /first line/), "head -n 1 archive/2025/scan.txt", "With head and tail, -n says how many lines. head -n 1 is only the first line."],
    ["A file that ends in .gz is packed. zcat shows it unpacked: zcat logs/old.log.gz", used(/^zcat\b/, /09:00/), "zcat logs/old.log.gz", "cat would show rubbish here. zcat unpacks it on the screen, and the file stays packed."],
    ["Only the line you need: zcat logs/old.log.gz | grep ERROR", used(/^zcat\b.*\|\s*grep\b/, /ERROR/), "zcat logs/old.log.gz | grep ERROR", "The pipe works with zcat as with cat."],
    ["A .tar.gz is a whole folder packed in one file. What's in it? tar -tzf box.tar.gz", used(/^tar\s+-?\w*t/, /note\.txt/), "tar -tzf box.tar.gz", "t for list, z for packed, f for the file. tar -xzf would unpack it here."],
    ["Start a script: ./hi.sh", (b, l, o, e) => /hi\.sh/.test(l) && /denied/i.test(e), "./hi.sh", "Permission denied: the file may not run yet."],
    ["Look at its rights: ls -l hi.sh", used(/^ls\s+-\w*l/, /hi\.sh/), "ls -l hi.sh", "rw-r--r--: there is no x, the right to run, anywhere."],
    ["Give yourself the right to run it: chmod u+x hi.sh", b => /[1357]/.test(b.info(H + "/hi.sh").perm.slice(-3)[0]), "chmod u+x hi.sh", "u is you, the owner. +x adds the right to run."],
    ["Start it again: ./hi.sh", (b, l, o) => /hi\.sh/.test(l) && /it runs/.test(o), "./hi.sh", "It runs. ./ means: the file in this folder."]
  ] });

const service = adm({ title: "Warm-up: how a healthy service looks", svc: { nginx: { desc: "A high performance web server", on: true, enabled: true, port: 80, web: () => "<h1>Contoso</h1>\n", log: ["Dec  5 08:00:01 lab01 systemd[1]: Started nginx.service - A high performance web server."] } },
  brief: "A service is a program that always runs in the background, such as a web server. Before you repair a broken one against the clock, look at a healthy one. No clock here.",
  why: "Now you know what good looks like. In the next task it doesn't, and you'll see the difference.",
  steps: [
    ["How is the web server? systemctl status nginx", used(/^(sudo\s+)?systemctl\s+status\s+nginx/), "systemctl status nginx", "active (running): it's fine. enabled means: it also starts when the server starts. nginx is the name of the web server."],
    ["Ask it for a page: curl localhost", used(/^curl\s/, /Contoso/), "curl localhost", "curl is a browser without pictures. localhost is this server itself."],
    ["Stop it: sudo systemctl stop nginx", b => !b.svc.nginx.on, "sudo systemctl stop nginx", "Now the site is down, on purpose."],
    ["What does a visitor see now? curl localhost", (b, l, o, e) => /^curl\s/.test(l) && /refused|failed/i.test(e + o), "curl localhost", "Connection refused: the server is there, but nobody answers at that door.", b => b.svc.nginx.on ? "nginx is running again. Stop it first: sudo systemctl stop nginx" : ""],
    ["And the status? systemctl status nginx", (b, l, o) => /status\s+nginx/.test(l) && /inactive|dead|failed/.test(o), "systemctl status nginx", "inactive (dead). If it had crashed, it would say failed."],
    ["Start it again.", b => b.svc.nginx.on, "sudo systemctl start nginx", "restart is stop and start in one."],
    ["Read what it wrote down: journalctl -u nginx", used(/^(sudo\s+)?journalctl\s.*nginx/), "journalctl -u nginx", "The log of this one service. When something breaks, the reason is nearly always here."],
    ["Is there room on the disks? df -h", used(/^df\b/), "df -h", "Look at Use%. At 100% nothing can be saved, and services stop."],
    ["And memory? free -h", used(/^free\b/), "free -h", "available is what's still left. These two are the first things to check on a slow server."]
  ] });

const site = adm({ title: "Warm-up: ports, certificates and timers", proc: [{ pid: 4120, name: "python3", user: "admin", cmd: "python3 -m http.server 8000", port: 8000, bind: "0.0.0.0" }],
  svc: { nginx: { desc: "A high performance web server", on: true, enabled: true, port: 80, web: () => "<h1>Contoso</h1>\n" }, "certbot.timer": { desc: "Run certbot twice daily", on: false, enabled: false } },
  cmd: (b, n, a) => n !== "certbot" ? undefined : a[0] === "certificates" ? "Found the following certs:\n  Certificate Name: www.contoso.com\n    Expiry Date: 2027-02-03 08:41:10+00:00 (VALID: 60 days)\n" : a[0] === "renew" ? "Cert not yet due for renewal\n" : { e: "Usage: certbot certificates | certbot renew\n", code: 1 },
  brief: "A site that's down is nearly always a port or a certificate. Here everything still works. Look at both once, before the job with the clock.",
  why: "Who holds the port, until when the certificate is valid, and whether a timer renews it. Those three questions solve most sites that are down.",
  steps: [
    ["Which programs listen on which port? sudo ss -tlnp", used(/ss\s+-\w*l/, /python3/), "sudo ss -tlnp", "Each line is a door (a port) and the program behind it, with its number: pid. 22 is SSH, 80 is nginx, and on 8000 somebody forgot a test."],
    ["Find it in the list of programs: ps aux | grep python", used(/^ps\b.*\|\s*grep\b/, /python3/), "ps aux | grep python", "The second column is the same number, 4120. The first one says who started it."],
    ["Stop it by its number: kill 4120", b => !b.proc.some(p => p.pid === 4120), "kill 4120", "kill stops one program. Check the number twice: another number stops something else."],
    ["Until when is the certificate of the site valid? sudo certbot certificates", used(/certbot\s+certificates/), "sudo certbot certificates", "A certificate proves the site is real, and has a last day. This one has 60 days left."],
    ["After a new certificate, nginx must read its files again, without stopping: sudo systemctl reload nginx", ran(/systemctl\s+reload\s+nginx/), "sudo systemctl reload nginx", "reload reads the files again. restart stops it for a moment, and visitors see an error."],
    ["Who renews the certificate in time? A timer. Look: systemctl status certbot.timer", used(/status\s+certbot\.timer/, /disabled/), "systemctl status certbot.timer", "inactive and disabled: nothing renews it. In 60 days customers get a warning."],
    ["Turn it on, now and after every restart: sudo systemctl enable --now certbot.timer", b => b.svc["certbot.timer"].on && b.svc["certbot.timer"].enabled, "sudo systemctl enable --now certbot.timer", "enable is for every restart, --now is for now as well."],
    ["Look again: systemctl status certbot.timer", used(/status\s+certbot\.timer/, /active \(running\)/), "systemctl status certbot.timer", "active and enabled. Look, change, look again."]
  ] });

const NGX = "/etc/nginx/sites-enabled/site";
const fix = adm({ title: "Warm-up: rights for a service, and a typing mistake", users: { app: [] }, files: { "/etc/app/config.yml": "db_password: secret\n", [NGX]: "server {\n  listen 80;\n  sever_name www.contoso.com;\n}\n" }, meta: { "/etc/app": { owner: "root", group: "root" }, "/etc/app/config.yml": { owner: "root", group: "root", perm: "600" } },
  svc: { app: { desc: "Contoso app", on: false, failed: true, enabled: true, user: "app", exec: "/opt/app/run", fail: b => b.as("app", () => b.can("/etc/app/config.yml", 4)) ? "" : "PermissionError: [Errno 13] Permission denied: '/etc/app/config.yml'", log: ["Dec  5 06:00:02 lab01 app[3311]: PermissionError: [Errno 13] Permission denied: '/etc/app/config.yml'", "Dec  5 06:00:02 lab01 systemd[1]: app.service: Failed with result 'exit-code'."] } },
  cmd: (b, n, a) => n !== "nginx" ? undefined : !a.includes("-t") ? { e: "Use nginx -t to test the settings.\n", code: 1 } : /sever_name/.test(b.fs.get(NGX) || "") ? { e: `nginx: [emerg] unknown directive "sever_name" in ${NGX}:3\nnginx: configuration file /etc/nginx/nginx.conf test failed\n`, code: 1 } : "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful\n",
  brief: "A service that won't start nearly always says why in its log: no right to read a file, or a typing mistake. Here you repair one of each, without a clock.",
  why: "Who runs it, who may read it, and test before you restart. That's the whole job that comes next.",
  steps: [
    ["Why doesn't it run? systemctl status app", used(/status\s+app/), "systemctl status app", "failed. Under it are the last lines of its log: Permission denied on its settings file."],
    ["As which user does it run? systemctl cat app", used(/systemctl\s+cat\s+app/, /User=app/), "systemctl cat app", "User=app: the program runs as the user app, not as root."],
    ["And who may read its settings? ls -l /etc/app", used(/^(sudo\s+)?ls\s+-\w*l/, /config/), "ls -l /etc/app", "rw------- root root: only root may read it, so app may not."],
    ["Give the file to the group app: sudo chown root:app /etc/app/config.yml", b => b.info("/etc/app/config.yml").group === "app", "sudo chown root:app /etc/app/config.yml", "First the owner, after the : the group. root stays the owner."],
    ["Let the group read it, and nobody else: sudo chmod 640 /etc/app/config.yml", b => /^0?640$/.test(b.info("/etc/app/config.yml").perm), "sudo chmod 640 /etc/app/config.yml", "6 for the owner: read and write. 4 for the group: read. 0 for all others: nothing. Never 777."],
    ["Start it again: sudo systemctl restart app", b => b.svc.app.on, "sudo systemctl restart app", "It can read its settings now, so it runs."],
    ["Now nginx. Test its settings: sudo nginx -t", (b, l, o, e) => /nginx\s+-t/.test(l) && /sever_name/.test(o + e), "sudo nginx -t", "It names the file and the line: line 3 says sever_name instead of server_name."],
    ["Repair it without an editor: sudo sed -i 's/sever_name/server_name/' /etc/nginx/sites-enabled/site", b => /\bserver_name/.test(b.fs.get(NGX) || ""), "sudo sed -i 's/sever_name/server_name/' /etc/nginx/sites-enabled/site", "s/old/new/ replaces old by new. -i changes the file itself."],
    ["Test again: sudo nginx -t", (b, l, o, e) => /nginx\s+-t/.test(l) && /syntax is ok/.test(o) && !e, "sudo nginx -t", "Test first, then restart. A restart with a mistake in it keeps the site down."]
  ] });

const cause = adm({ title: "Warm-up: look the way the server does", users: { backup: [] }, files: { "/opt/job.sh": "#!/bin/bash\necho backup done\n", "/etc/hosts": "127.0.0.1 localhost\n# temporary, for a test in 2023\n10.0.0.51 db.contoso.local\n", "/etc/fstab": "UUID=1c9e-41aa /      ext4  defaults  0 1\nUUID=7d20-c4f7 /data  ext4  defaults  0 2\n" }, dirs: ["/data"], meta: { "/opt/job.sh": { perm: "744" } }, dns: { "db.contoso.local": "10.0.0.88" },
  disks: [["sda1", "ext4", "1c9e-41aa", "/"], ["sdb1", "ext4", "7d20-c4f7", b => (b.st.mounts || []).length ? "/data" : ""]],
  mount: (b, a) => { if (!a.includes("-a")) return { e: "mount: in this warm-up: sudo mount -a\n", code: 1 }; b.st.mounts = [["/dev/sdb1", "500G", "212G", "263G", "45%", "/data"]]; return ""; },
  svc: { web: { desc: "Contoso web site", on: true, enabled: true }, mailer: { desc: "Mail for the shop", on: false, enabled: true, failed: true } },
  brief: "On a broken server nobody tells you where to look. These are the ways to look that work everywhere: as the right user, with the right name, at the disks and at all services at once.",
  why: "Do it as the user who has the problem, compare what DNS says with what the server uses, and look at the whole list. Then the cause shows itself.",
  steps: [
    ["A timer runs /opt/job.sh as the user backup. Do the same by hand: sudo -u backup /opt/job.sh", (b, l, o, e) => /sudo\s+-u\s+backup\b/.test(l) && /denied/i.test(e), "sudo -u backup /opt/job.sh", "Permission denied. Now you see the error that the timer keeps to itself."],
    ["Let everyone run it: sudo chmod 755 /opt/job.sh", b => /^0?755$/.test(b.info("/opt/job.sh").perm), "sudo chmod 755 /opt/job.sh", "7 for the owner: everything. 5 for the group and all others: read and run."],
    ["Try it again as backup: sudo -u backup /opt/job.sh", (b, l, o) => /sudo\s+-u\s+backup\b/.test(l) && /backup done/.test(o), "sudo -u backup /opt/job.sh", "It works for the user that matters."],
    ["Which address does DNS give for db.contoso.local? dig db.contoso.local", used(/^dig\b/, /10\.0\.0\.88/), "dig db.contoso.local", "DNS is the phone book of the network. It says 10.0.0.88."],
    ["And which one does this server really use? getent hosts db.contoso.local", used(/^getent\s+hosts\b/, /10\.0\.0\.51/), "getent hosts db.contoso.local", "Another one: 10.0.0.51. The file /etc/hosts goes before DNS, and it has an old line."],
    ["Which disks are there? lsblk -f", used(/^lsblk\b/, /sdb1/), "lsblk -f", "Each disk with its UUID, a number that never changes. sdb1 isn't connected anywhere yet."],
    ["/etc/fstab says which disk goes where. Connect them all now: sudo mount -a", b => !!(b.st.mounts || []).length, "sudo mount -a", "mount -a does what a restart does with /etc/fstab. No error means: the next restart is safe."],
    ["All services in one list: systemctl", used(/^systemctl\s*$/, /failed/), "systemctl", "One says failed: that's where to look first, with systemctl status mailer."]
  ] });

const script = adm({ title: "Warm-up: a script file, and a list", users: { ada: [] }, files: { "/home/admin/names.txt": "ada\nzoe\n" },
  brief: "Both tasks start with an empty screen and a script you write yourself. First a tiny one, then a loop that reads a list.",
  why: "Write it in nano, make it run, try it. And a loop that reads a file asks a question for every line.",
  steps: [
    ...edit("Open an editor: `nano hello.sh`. Type two lines: `#!/bin/bash` and below it `echo \"Hello $1\"`. Then save.", "nano hello.sh    In it two lines: #!/bin/bash and echo \"Hello $1\". Then Save.", "The first line says which program reads it. $1 is the first word you type behind the name of the script.", [/^#!\s*\/(usr\/)?bin\/(env )?bash\s*\n[^]*echo\s+[^\n]*\$1/], "hello.sh should have two lines: #!/bin/bash, and below it echo \"Hello $1\".", "#!/bin/bash\necho \"Hello $1\"\n", b => file(b, "/home/admin/hello.sh")),
    ["Make it run: chmod +x hello.sh", b => /[1357]/.test(b.info("/home/admin/hello.sh").perm.slice(-3)[0]) && /\$1/.test(file(b, "/home/admin/hello.sh") || ""), "chmod +x hello.sh", "x for execute: this file may be started.", b => !/\$1/.test(file(b, "/home/admin/hello.sh") || "") ? "hello.sh doesn't have the two lines yet. Open it with nano hello.sh, type them, and save." : ""],
    ["Run it with a name: ./hello.sh Ada", (b, l, o) => /hello\.sh/.test(l) && /Hello Ada/i.test(o), "./hello.sh Ada", "Hello Ada. The word behind the name became $1."],
    ["Read a file line by line: while read -r n; do echo \"Hi $n\"; done < names.txt", (b, l, o) => /^while\b/.test(l) && /Hi ada\s+Hi zoe/.test(o), "while read -r n; do echo \"Hi $n\"; done < names.txt", "< names.txt behind done gives the file to the loop. read puts one line in n each time."],
    ["Is there a user ada? id ada", used(/^id\s+ada\b/, /uid=/), "id ada", "Yes: her number and her groups."],
    ["And zoe? id zoe", (b, l, o, e) => /^id\s+zoe\b/.test(l) && /no such user/.test(e), "id zoe", "No such user. That's the answer a script needs, before it makes an account."],
    ["Ask it without any text on the screen: if id zoe > /dev/null 2>&1; then echo there; else echo new; fi", (b, l, o) => /^if\b/.test(l) && /^\s*new\s*$/.test(o), "if id zoe > /dev/null 2>&1; then echo there; else echo new; fi", "> /dev/null throws the text away, 2>&1 the errors too. The if only looks at yes or no."],
    ["All together: while read -r n; do if id \"$n\" > /dev/null 2>&1; then echo \"$n is there\"; else echo \"$n is new\"; fi; done < names.txt", (b, l, o) => /^while\b/.test(l) && /ada is there\s+zoe is new/.test(o), "while read -r n; do if id \"$n\" > /dev/null 2>&1; then echo \"$n is there\"; else echo \"$n is new\"; fi; done < names.txt", "In a script you put each part on its own line. That's the heart of the task with the list."]
  ] });

const loop = adm({ title: "Warm-up: your first loop", files: { "/srv/shops/breda.log": "09:01 OK\n09:02 ERROR card reader\n09:07 ERROR card reader\n", "/srv/shops/delft.log": "09:00 OK\n09:05 OK\n" },
  brief: "Bash can do the same as PowerShell: boxes, loops and choices. Only the spelling is different. You build one line, piece by piece.",
  why: "By hand for one, then a loop with echo, then the count, then the if. Every script in this job grows like that.",
  steps: [
    ["Put a name in a box: name=ada", b => b.env.name === "ada", "name=ada", "No $ in front, and no spaces around the =", (b, l) => /^\$?name\s*=\s*ada/.test(l) ? "Close. No $ in front, and no space around the =" : ""],
    ["Read it: echo \"Hello $name\"", (b, l, o) => /\$/.test(l) && /Hello ada/i.test(o), "echo \"Hello $name\"", "To read a box, it does get a $."],
    ["A loop on one line: for n in ada ben; do echo \"Hello $n\"; done", (b, l, o) => /^for\b/.test(l) && /Hello ada\s+Hello ben/i.test(o), "for n in ada ben; do echo \"Hello $n\"; done", "Between do and done stands what happens for each one."],
    ["Files work too: for f in /srv/shops/*.log; do echo \"$f\"; done", (b, l, o) => /^for\b/.test(l) && /breda\.log\s+\S*delft\.log/.test(o), "for f in /srv/shops/*.log; do echo \"$f\"; done", "The * makes a list of all files that fit."],
    ["Count for one file how often ERROR is in it: grep -c ERROR /srv/shops/breda.log", (b, l, o) => /grep\s/.test(l) && /^\s*2\s*$/.test(o), "grep -c ERROR /srv/shops/breda.log", "-c counts the lines."],
    ["Keep that number in a box: n=$(grep -c ERROR /srv/shops/breda.log)", b => b.env.n === "2", "n=$(grep -c ERROR /srv/shops/breda.log)", "$( ) runs the command, and gives you its answer."],
    ["Ask something about it: if [ \"$n\" -gt 0 ]; then echo \"Look here\"; fi", (b, l, o) => /^if\b/.test(l) && /look here/i.test(o), "if [ \"$n\" -gt 0 ]; then echo \"Look here\"; fi", "-gt is greater than. Mind the spaces inside the [ ]. The end of an if is fi."],
    ["Put the count in the loop: for f in /srv/shops/*.log; do n=$(grep -c ERROR \"$f\"); echo \"$f $n\"; done", (b, l, o) => /^for\b/.test(l) && /breda\.log\W+2\s+\S*delft\.log\W+0/.test(o), "for f in /srv/shops/*.log; do n=$(grep -c ERROR \"$f\"); echo \"$f $n\"; done", "2 and 0. In a script you put each part on a line of its own, which reads a lot better."],
    ["Some commands say things you don't need. Throw that away: ls /nope 2> /dev/null", (b, l) => /\/dev\/null/.test(l), "ls /nope 2> /dev/null", "/dev/null is a bin without a bottom. 2> is only the error text, > the normal text."]
  ] });

G.psfirst = [ask, pipe, people].map(t => [t]); // a job of its own, before "PowerShell at work"
// The warm-up of a job: small steps before it asks something new. Not saved, no score.
G.warm = { __proto__: null, cmd: [search, close, bat1], psscript: [inside, report], psauto: [remote, cloud], wargame: [walk], wargame2: [pipes, files], wargame3: [keys], srvbuild: [serve, timer], "srv-disk": [service], "srv-port": [site], "srv-perm": [fix], srvmore: [cause], bashscript: [loop, script] };
}
