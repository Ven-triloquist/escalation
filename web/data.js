// Escalation: all game content. Every person, company, domain and address here is fictional
// (Contoso is Microsoft's own sample company name).
window.GAME = (() => {

const ranks = ["Trainee bench tech", "Helpdesk analyst (L1)", "Desktop support (L2)", "Systems admin (L3)", "Support lead", "Head of support"];

/* ---------- Stage 0: Foundations ---------- */
const buildParts = [
  { id: "standoffs", label: "Standoffs", needs: [], tip: "Brass standoffs keep the board off the metal case. Skip them and you short the motherboard." },
  { id: "cpu", label: "CPU", needs: [], tip: "Line up the gold triangle with the socket mark. It drops in with zero force." },
  { id: "paste", label: "Thermal paste", needs: ["cpu"], why: "The paste goes on the CPU, so the CPU has to be in first.", tip: "A pea-sized dot is enough. Pressure spreads it." },
  { id: "cooler", label: "CPU cooler", needs: ["paste"], why: "Paste first. A cooler without paste lets the CPU hit 100 °C in seconds.", tip: "Tighten the screws crosswise, a few turns each." },
  { id: "ram", label: "RAM, 2 sticks", needs: [], tip: "Push until both latches click.", choice: { q: "Two sticks on a four-slot board. Which slots?", a: ["A2 + B2 (second and fourth)", "A1 + A2 (side by side)", "B1 + B2 (the last two)"], why: "Dual channel needs one stick per channel. Most manuals say A2 and B2 for two sticks." } },
  { id: "m2", label: "M.2 SSD", needs: [], tip: "Insert at 30°, press down, fix with the small screw." },
  { id: "board", label: "Mount motherboard", needs: ["standoffs", "cpu", "cooler", "ram", "m2"], why: "Fit the CPU, cooler, RAM and M.2 while the board is on the bench, and put standoffs in the case first. Inside the case it is cramped and risky.", tip: "Fit the I/O shield first, then screw the board onto the standoffs." },
  { id: "psu", label: "Power supply", needs: [], tip: "Fan facing down when the case has a bottom vent." },
  { id: "gpu", label: "Graphics card", needs: ["board"], why: "The graphics card plugs into the motherboard's PCIe slot, so the board must be mounted.", tip: "Remove the slot covers, push into the top PCIe x16 slot until it clicks." },
  { id: "cables", label: "Connect cables", needs: ["board", "psu", "gpu"], why: "Cables run from the PSU to the board and the GPU. All three must be in place.", tip: "24-pin to the board, 8-pin to the CPU, PCIe power to the GPU." },
  { id: "power", label: "Power on", needs: ["standoffs", "cpu", "paste", "cooler", "ram", "m2", "board", "psu", "gpu", "cables"], why: "Not everything is installed yet. Check the parts tray.", tip: "Fans spin. Now watch the debug LEDs." }
];
const buildAfter = [
  { q: "Fans spin, but the screen stays black and the motherboard's DRAM debug LED stays lit. Most likely cause?", a: ["A RAM stick is not fully seated", "The power supply is dead", "Windows is corrupted", "The graphics driver is missing"], why: "The DRAM LED means memory training failed. Reseat both sticks until both latches click. A dead PSU would not spin the fans, and Windows and drivers load much later." },
  { q: "It boots into BIOS. Your RAM is rated 6000 MT/s but shows 4800. What do you turn on?", a: ["XMP / EXPO memory profile", "Secure Boot", "Fast Boot", "CSM legacy mode"], why: "RAM runs at a safe default speed until you enable its XMP (Intel) or EXPO (AMD) profile." }
];

const partsQuiz = [
  { q: "Which part keeps your files when the power is off?", a: ["SSD", "RAM", "CPU cache", "GPU memory"], why: "Storage (SSD or HDD) is non-volatile. RAM, cache and VRAM lose everything without power." },
  { q: "What does POST do?", a: ["Checks the hardware before the OS loads", "Installs Windows updates", "Tests the internet connection", "Formats the boot drive"], why: "Power-On Self-Test: the firmware checks CPU, memory and video before handing over to the bootloader." },
  { q: "A laptop battery is visibly swollen. What now?", a: ["Power off, stop using it, replace it and recycle it as hazardous waste", "Press the case shut and keep using it", "Keep it charging so it stays stable", "Pierce it to release the pressure"], why: "Swollen lithium cells can catch fire. Never puncture or charge them." },
  { q: "Which cable carries digital video and audio together?", a: ["HDMI", "VGA", "PS/2", "Cat 6 to a monitor"], why: "HDMI (and DisplayPort) carry both. VGA is analogue video only." },
  { q: "An 80 Plus Gold label on a power supply tells you…", a: ["How efficient it is", "Its maximum wattage", "That it is modular", "How quiet it is"], why: "80 Plus is an efficiency rating: Gold wastes less energy as heat than Bronze." },
  { q: "You are about to touch bare components. What protects them?", a: ["A grounded anti-static wrist strap", "Rubber gloves", "Working on carpet", "Unplugging the monitor"], why: "Static discharge can kill chips without a visible spark. Ground yourself." },
  { q: "An NVMe SSD talks to the computer over…", a: ["PCIe lanes via the M.2 slot", "A SATA data cable", "USB", "The 24-pin power connector"], why: "NVMe uses PCIe, which is why it is several times faster than SATA." },
  { q: "Which RAID level mirrors two disks?", a: ["RAID 1", "RAID 0", "RAID 5", "RAID 10 with one disk"], why: "RAID 1 writes the same data to both disks. RAID 0 stripes with no redundancy." }
];

const benchCases = [
  { title: "Dead desktop", who: "Front desk PC", report: "It just won't turn on. No lights, no fans, nothing.", par: 6,
    checks: [
      { t: "Test the wall socket with a lamp", cost: 2, r: "The lamp works. The socket is fine." },
      { t: "Check the power cable at both ends", cost: 1, r: "Firmly seated at both ends." },
      { t: "Look at the switch on the back of the PSU", cost: 1, r: "The rocker switch is set to O, which means off. Someone bumped it while cleaning." },
      { t: "Paperclip-test the power supply", cost: 8, r: "With the switch on, the PSU fan spins. The PSU works." }
    ],
    fixes: [
      { t: "Flip the PSU switch to I and press power", cost: 1, ok: true, r: "It boots. Total fix: one switch." },
      { t: "Replace the motherboard", cost: 40, r: "Same result: nothing. You replaced a working board." },
      { t: "Replace the power supply", cost: 20, r: "The new PSU also needs its switch on. Wasted part." }
    ] },
  { title: "Hot, slow laptop", who: "Sales laptop", report: "My laptop is super slow and the fan is screaming. It gets really hot on my lap.", par: 8,
    checks: [
      { t: "Open Task Manager", cost: 2, r: "CPU use is 30% and no single process stands out. Memory 55%." },
      { t: "Read the temperatures with a hardware monitor", cost: 3, r: "CPU at 98 °C and throttling to 0.8 GHz." },
      { t: "Look at the air vents with a torch", cost: 2, r: "The intake grille is packed with dust and fluff." }
    ],
    fixes: [
      { t: "Blow out the vents and fan with compressed air", cost: 6, ok: true, r: "Temperatures drop to 68 °C and the clock speed recovers. Fast again." },
      { t: "Add more RAM", cost: 20, r: "Memory was never the bottleneck. Still hot and slow." },
      { t: "Reinstall Windows", cost: 60, r: "Two hours later it is still overheating." }
    ] },
  { title: "Beeps after an upgrade", who: "Design workstation", report: "I added more memory myself. Now it beeps and the screen stays black.", par: 6,
    checks: [
      { t: "Listen to the beep pattern", cost: 1, r: "Repeating long beeps. On this board that is a memory error." },
      { t: "Open the side panel and look at the new stick", cost: 2, r: "The new stick sits at an angle and one latch is open." },
      { t: "Check the monitor cable", cost: 1, r: "Connected to the graphics card. Fine." }
    ],
    fixes: [
      { t: "Reseat the new RAM stick until both latches click", cost: 2, ok: true, r: "One short beep and it boots. 32 GB detected." },
      { t: "Flash the BIOS", cost: 15, r: "Risky, and the beeps stay. Firmware was not the problem." },
      { t: "Replace the graphics card", cost: 25, r: "Still beeping. The beeps said memory." }
    ] }
];

const exam0 = [
  { q: "Which memory is volatile?", a: ["RAM", "SSD", "Hard disk", "USB stick"], why: "RAM loses its contents without power." },
  { q: "What does thermal paste do?", a: ["Fills tiny gaps so heat moves from CPU to cooler", "Glues the cooler on", "Insulates the CPU electrically", "Stops dust"], why: "Metal surfaces are never perfectly flat. Paste fills the air gaps." },
  { q: "What is a UPS for?", a: ["Keeping a system running through a short power cut, long enough to shut down safely", "Speeding up the internet", "Shipping parts", "Cooling the server room"], why: "Uninterruptible Power Supply: battery backup and clean power." },
  { q: "You need to boot from a USB installer. Where do you change that?", a: ["Boot order in BIOS/UEFI", "Device Manager", "Disk Management", "Control Panel > Power"], why: "The firmware decides which device boots first." },
  { q: "Which part draws the most power in a gaming PC?", a: ["Graphics card", "RAM", "SSD", "Case fans"], why: "A modern GPU can draw several hundred watts. Size the PSU for it." },
  { q: "Laser printer: which part melts the toner onto the paper?", a: ["Fuser", "Drum", "Transfer roller", "Toner hopper"], why: "The fuser uses heat and pressure. That is why pages come out warm." },
  { q: "A laptop lists no Wi-Fi networks at all. Check this first:", a: ["Airplane mode or the wireless key", "Replace the Wi-Fi card", "Reinstall the OS", "Reset the router"], why: "Start with the cheapest, most likely cause." },
  { q: "A single pixel always shows red. That is a…", a: ["Stuck pixel", "Driver crash", "Wrong resolution", "Bad HDMI cable"], why: "A stuck pixel is a hardware fault in the panel and stays in one spot." }
];

/* ---------- Stage 1: Helpdesk ---------- */
const triageItems = [
  { text: "The whole Finance floor can't open the shared drive. Month-end close is today.", p: "P1", r: "Server team", why: "A whole department is blocked on a deadline. High impact and high urgency. L1 confirms the scope, then escalates fast." },
  { text: "I forgot my password and now I'm locked out.", p: "P3", r: "Fix at L1", why: "One user, routine fix. Verify who they are, then unlock and reset." },
  { text: "I clicked a link in an email about my bank login and typed my work password.", p: "P2", r: "Security", why: "Compromised credentials are urgent. Security leads, and the password gets reset right away." },
  { text: "Can I get Visio installed? I need it next month.", p: "P4", r: "Fix at L1", why: "A standard software request with no urgency." },
  { text: "Printer on floor 3 says paper jam. Floor 2 printer works fine.", p: "P4", r: "Fix at L1", why: "There is a workaround (another printer), so impact is low." },
  { text: "Customer web shop is down. Orders are failing.", p: "P1", r: "Server team", why: "Customers and revenue are affected right now. Top priority." },
  { text: "Wi-Fi in meeting room B keeps dropping. Cable works.", p: "P3", r: "Network team", why: "Annoying with a workaround, and the cause is in the network layer." },
  { text: "The CEO's laptop won't boot and the board meeting starts in 1 hour.", p: "P2", r: "Fix at L1", why: "One user, but the deadline is hard. Hand over a loaner laptop now and repair later." }
];
const triageFields = [
  { key: "p", label: "Priority", opts: ["P1", "P2", "P3", "P4"], near: true },
  { key: "r", label: "Route to", opts: ["Fix at L1", "Network team", "Server team", "Security"] }
];

const skillsQuiz = [
  { q: "A user writes in all caps: THIS IS THE THIRD TIME MY EMAIL BROKE. Your first line?", a: ["\"I'm sorry this keeps happening. I'll take it from here and stay on it until it's fixed.\"", "\"Please don't shout.\"", "\"Have you tried restarting?\"", "\"Email issues go to a different team.\""], why: "Acknowledge and take ownership first. People calm down when someone owns the problem." },
  { q: "\"The internet is broken.\" Your best first question?", a: ["\"What are you trying to open, and what exactly do you see?\"", "\"Is it plugged in?\"", "\"Which browser version do you use?\"", "\"Have you cleared your cookies?\""], why: "Find out the real symptom before you guess. It is often one website or one app." },
  { q: "Which ticket note is best?", a: ["Outlook prompted for password since yesterday's reset. Removed old credential in Credential Manager, signed in again, user confirmed mail works. Closed.", "Fixed Outlook.", "User had issues, did some stuff, seems fine now.", "Password problem. Told user to restart."], why: "Symptom, cause, action, confirmation. The next tech can follow it without asking anyone." },
  { q: "When may you close a ticket?", a: ["When the user confirms it's fixed, or after the agreed no-response period", "As soon as you've applied a fix", "At the end of your shift", "When the SLA is about to breach"], why: "A fix isn't done until the user says it works. Closing early inflates numbers and annoys people." },
  { q: "It's beyond your access. What do you do?", a: ["Escalate with full notes and tell the user who has it and when to expect an update", "Keep trying until it works", "Close it and ask the user to raise a new one", "Escalate with no notes so the next team starts fresh"], why: "A good escalation means nobody asks the user the same questions twice." },
  { q: "Before you take remote control of someone's screen…", a: ["Ask permission and say what you'll do", "Just connect, it's faster", "Ask for their password", "Wait until they've gone home"], why: "Consent and transparency. People may have private things open." }
];

const shiftTickets = [
  { title: "Outlook keeps asking for my password", who: "Maria, Finance", p: "P3", report: "Since this morning Outlook pops up a password box every few minutes.",
    checks: [
      { t: "Ask if the password changed recently", cost: 1, r: "Yes, she changed it yesterday on the web portal." },
      { t: "Open Credential Manager", cost: 2, r: "There is an old saved Office credential from last month." }
    ],
    fixes: [
      { t: "Remove the stale credential and sign in again", cost: 2, ok: true, r: "No more prompts." },
      { t: "Rebuild her mail profile", cost: 10, r: "It rebuilds and still prompts. The stale credential is still there." }
    ],
    notes: ["Stale saved credential after password change. Removed it in Credential Manager, user signed in, prompts gone. Confirmed with user.", "Outlook fixed.", "Did a profile thing and some credential stuff."] },
  { title: "Printer says offline", who: "Reception", p: "P4", report: "The front desk printer shows offline and nothing prints.",
    checks: [
      { t: "Look at the printer's display", cost: 1, r: "It says Ready, IP 192.168.1.50." },
      { t: "Ping the printer", cost: 1, r: "Replies in 2 ms." },
      { t: "Open the print queue", cost: 1, r: "A job from 09:02 is stuck in Error and blocks everything behind it." }
    ],
    fixes: [
      { t: "Cancel the stuck job and restart the print spooler", cost: 2, ok: true, r: "The queue clears and test page prints." },
      { t: "Reinstall the printer driver", cost: 8, r: "The stuck job is still blocking the queue." }
    ],
    notes: ["Stuck job (09:02) blocked queue. Cancelled job, restarted spooler, test page OK.", "Printer working now.", "Reinstalled stuff, then it printed."] },
  { title: "No internet on my laptop", who: "Joris, Sales", p: "P3", report: "Nothing loads. Teams, browser, nothing.",
    checks: [
      { t: "Ask if colleagues have the same problem", cost: 1, r: "No, only him." },
      { t: "Look at the network icon", cost: 1, r: "An airplane symbol. Airplane mode is on." }
    ],
    fixes: [
      { t: "Turn airplane mode off", cost: 1, ok: true, r: "Wi-Fi reconnects and everything loads." },
      { t: "Reset the office router", cost: 5, r: "You just disconnected 40 people. His laptop is still offline." }
    ],
    notes: ["Airplane mode was on (Fn key). Turned off, Wi-Fi reconnected, user confirmed.", "Internet OK.", "Router reset done."] },
  { title: "Account locked", who: "Caller says: Pieter, Logistics", p: "P3", report: "I'm locked out, can you just reset my password quickly? I'm in a hurry.",
    checks: [
      { t: "Verify identity: call back on the number in the directory", cost: 2, r: "Pieter answers on his registered number and confirms the request." },
      { t: "Check the lockout source", cost: 2, r: "Old password still saved on his phone's mail app." }
    ],
    fixes: [
      { t: "Unlock, set a temporary password, force change at next logon", cost: 2, ok: true, needs: [0], needMsg: "You reset a password without verifying the caller. Hurry and pressure are the classic social engineering combo.", r: "He's back in and changes the password." }
    ],
    notes: ["Identity verified by callback. Unlocked, temp password with forced change. Lockout source: old password on phone mail app, user advised to update.", "Reset password.", "Unlocked, user was in a hurry."] },
  { title: "Email down?", who: "Multiple callers", p: "P1", report: "Five calls in two minutes: nobody can send or receive mail.",
    checks: [
      { t: "Check the monitoring dashboard", cost: 1, r: "Mail server MX01 has been unreachable for 6 minutes. Alarm is red." },
      { t: "Test your own mailbox", cost: 1, r: "Your Outlook is disconnected too." }
    ],
    fixes: [
      { t: "Escalate to the Server team as a major incident", cost: 1, ok: true, r: "The Server team picks it up and you post a status message for callers." },
      { t: "Restart each caller's Outlook", cost: 10, r: "Doesn't help. The server is down." }
    ],
    notes: ["MX01 unreachable since 10:14 per monitoring, org-wide. Escalated to Server team as major incident, status message posted.", "Email broken for everyone.", "Escalated."] },
  { title: "Monitor says No signal", who: "Ahmed, HR", p: "P4", report: "After the cleaners came in, my second screen says no signal.",
    checks: [
      { t: "Check the cable at the PC end", cost: 1, r: "The DisplayPort cable hangs half out." },
      { t: "Check the monitor's input source", cost: 1, r: "Set to DisplayPort, which is correct." }
    ],
    fixes: [
      { t: "Reseat the DisplayPort cable", cost: 1, ok: true, r: "Picture is back." },
      { t: "Swap the monitor", cost: 10, r: "The new one also says no signal. The cable is still loose." }
    ],
    notes: ["DP cable loose at PC after cleaning. Reseated, both screens OK.", "Screen fixed.", "Swapped stuff."] },
  { title: "Teams mic not working", who: "Lotte, Marketing", p: "P3", report: "People can't hear me in Teams calls.",
    checks: [
      { t: "Open Teams device settings", cost: 1, r: "Microphone is set to the webcam mic, which is muted on the camera." },
      { t: "Check Windows microphone privacy", cost: 1, r: "Apps are allowed to use the microphone." }
    ],
    fixes: [
      { t: "Select the headset mic in Teams and make a test call", cost: 2, ok: true, r: "The test call plays her voice back clearly." },
      { t: "Reinstall Teams", cost: 10, r: "After reinstall it picks the webcam mic again." }
    ],
    notes: ["Teams used muted webcam mic. Set headset as mic, test call OK.", "Mic fixed.", "Reinstalled Teams."] },
  { title: "Pop-up: your PC is infected", who: "Wim, Warehouse", p: "P2", report: "A loud page says my computer has a virus and to call a support number.",
    checks: [
      { t: "Ask if he called the number or installed anything", cost: 1, r: "No, he called you straight away." },
      { t: "Look at the page", cost: 1, r: "A full-screen browser page with a fake Windows logo and a phone number. A tech support scam." }
    ],
    fixes: [
      { t: "Close the browser via Task Manager, run a full scan and report it to Security", cost: 3, ok: true, r: "Scan is clean. Security blocks the domain for everyone." },
      { t: "Call the number to see what they want", cost: 5, r: "Never engage with scammers from a company line." }
    ],
    notes: ["Tech support scam page, user did not call or install. Closed browser, full AV scan clean, reported URL to Security.", "Virus thing closed.", "Popup gone."] }
];

const exam1 = [
  { q: "Priority is usually worked out from…", a: ["Impact and urgency", "Who is shouting loudest", "The order tickets arrive in", "How hard the fix is"], why: "Impact (how many, how badly) times urgency (how soon it hurts)." },
  { q: "An SLA is…", a: ["An agreed target for response and resolution times", "A type of support licence", "The helpdesk software", "A security standard"], why: "A Service Level Agreement sets what users can expect and when." },
  { q: "First contact resolution means…", a: ["Solved during the first interaction, without escalation", "The first ticket of the day", "Calling the user back first", "Fixing the first step of a problem"], why: "A key helpdesk measure. Higher is better for users and cost." },
  { q: "Which is the strongest sign of phishing?", a: ["Urgent pressure plus a link to a look-alike domain", "An email with an attachment", "An email sent at night", "An email from a colleague"], why: "Urgency and a look-alike sender or link are the classic combination." },
  { q: "Windows command to check and repair system files?", a: ["sfc /scannow", "ipconfig /flushdns", "chkdsk /?", "gpupdate /force"], why: "System File Checker replaces corrupted Windows files." },
  { q: "Least privilege means…", a: ["People get only the access their job needs", "Everyone starts as admin", "Fewest people in IT", "No passwords for guests"], why: "It limits the damage from mistakes and compromised accounts." },
  { q: "Why keep a knowledge base?", a: ["So known fixes are reused and tickets get solved faster and the same way", "To store passwords", "For the auditors only", "To replace ticket notes"], why: "Write it once, solve it a hundred times." },
  { q: "Where do you turn off apps that start with Windows?", a: ["Task Manager > Startup apps", "Device Manager", "Disk Cleanup", "BIOS"], why: "Fewer startup apps means a faster logon." }
];

/* ---------- Stage 2: Desktop support ---------- */
const wargame = [
  { title: "Level 1: read the note", brief: "The password for the next level is in this directory. Find it, then type submit followed by the password.", home: "/home/lvl1", user: "lvl1",
    files: { "/home/lvl1/readme": "Welcome to the wargame.\nPassword: kettle42\n" }, pw: "kettle42",
    hints: ["List files with ls, read them with cat.", "cat readme, then submit kettle42"] },
  { title: "Level 2: hidden file", brief: "ls shows nothing useful. Files whose names start with a dot are hidden.", home: "/home/lvl2", user: "lvl2",
    files: { "/home/lvl2/notes.txt": "Nothing here. Look harder.\n", "/home/lvl2/.hidden_pass": "violet17\n" }, pw: "violet17",
    hints: ["ls -a shows hidden files.", "cat .hidden_pass"] },
  { title: "Level 3: spaces in the name", brief: "The password is in a file with spaces in its name.", home: "/home/lvl3", user: "lvl3",
    files: { "/home/lvl3/spaces in this filename": "harbor88\n" }, pw: "harbor88",
    hints: ["Wrap the filename in quotes.", "cat \"spaces in this filename\""] },
  { title: "Level 4: needle in a folder", brief: "The folder inhere has twelve files. Only one contains the word password.", home: "/home/lvl4", user: "lvl4",
    files: (() => { const f = {}; for (let i = 0; i < 12; i++) f["/home/lvl4/inhere/file" + String(i).padStart(2, "0")] = i === 7 ? "noise noise\npassword: copper23\nnoise\n" : "noise ".repeat(6 + i) + "\n"; return f; })(), pw: "copper23",
    hints: ["grep can search every file in a folder at once: grep -r <word> <folder>", "grep -r password inhere"] },
  { title: "Level 5: the one line", brief: "data.txt has hundreds of lines. The password is next to the word millionth.", home: "/home/lvl5", user: "lvl5",
    files: { "/home/lvl5/data.txt": (() => { const w = ["alpha", "bravo", "cedar", "delta", "ember", "fjord", "garnet", "hazel", "indigo", "juniper"]; let s = ""; for (let i = 0; i < 400; i++) { s += w[i % 10] + (i % 37) + "\t" + Math.abs(Math.sin(i + 1) * 1e9 | 0).toString(36) + "\n"; if (i === 233) s += "millionth\tfalcon09\n"; } return s; })() }, pw: "falcon09",
    hints: ["Don't read 400 lines. Search for the word.", "grep millionth data.txt"] }
];

const netLab = [
  { title: "Nothing works", brief: "Maria's PC reaches nothing, not even the gateway. Diagnose it from the command prompt, fix it, then type check.", prompt: "C:\\Users\\maria>", state: { dhcp: false, released: false },
    hints: ["Start with ipconfig. What kind of address does the PC have?", "169.254.x.x means no DHCP lease. Try ipconfig /release then ipconfig /renew.", "Run ipconfig /renew, then check."] },
  { title: "Websites won't load", brief: "Pieter can ping outside IP addresses but no website or intranet name loads. Company DNS servers are 10.0.0.53 according to the IT wiki. Fix it, then type check.", prompt: "C:\\Users\\pieter>", state: { dns: "10.0.0.99", flushed: false },
    hints: ["Compare ping 8.8.8.8 with ping intranet.contoso.local.", "Names fail, IPs work: a DNS problem. ipconfig /all shows which DNS server the PC uses.", "netsh interface ip set dns \"Ethernet\" static 10.0.0.53, then check."] },
  { title: "New PC, can't print", brief: "A newly set up PC at 192.168.10.130 can't reach the printer at 192.168.10.20. Office standard: 192.168.10.0/24, gateway 192.168.10.1. Fix it, then type check.", prompt: "C:\\Users\\newhire>", state: { mask: "255.255.255.128" },
    hints: ["Look closely at the subnet mask in ipconfig.", "A /25 mask (255.255.255.128) puts .130 in a different subnet from .1 and .20. The standard is /24.", "netsh interface ip set address \"Ethernet\" static 192.168.10.130 255.255.255.0 192.168.10.1, then check."] }
];

const adSetup = {
  ous: ["Finance", "HR", "IT", "Sales", "Leavers"],
  groups: ["FIN-All", "FIN-Share-RW", "HR-All", "IT-All", "SALES-All", "Domain Admins"],
  users: [
    { id: "mjansen", name: "Maria Jansen", ou: "Finance", status: "Locked", groups: ["FIN-All"] },
    { id: "tbakker", name: "Tom Bakker", ou: "IT", status: "Enabled", groups: ["IT-All"] },
    { id: "swit", name: "Sven de Wit", ou: "Sales", status: "Enabled", groups: ["SALES-All"] },
    { id: "arahman", name: "Aisha Rahman", ou: "Finance", status: "Enabled", groups: ["FIN-All"] },
    { id: "kdekker", name: "Kevin Dekker", ou: "Sales", status: "Enabled", groups: ["SALES-All"] },
    { id: "jsmit", name: "Joyce Smit", ou: "HR", status: "Enabled", groups: ["HR-All"] }
  ],
  tasks: [
    "Maria Jansen is locked out. She verified by callback. Unlock her account.",
    "Tom Bakker forgot his password. Reset it and force a change at next logon.",
    "Sven de Wit left today. His mail must be kept for 90 days. Handle the account the right way.",
    "Aisha Rahman needs write access to the Finance share (group FIN-Share-RW).",
    "Kevin Dekker asks for Domain Admins rights \"just for one day\" to install a tool.",
    "New hire Lisa Vos starts in Sales on Monday. She needs an account with the usual Sales group."
  ]
};

const exam2 = [
  { q: "A PC shows IP 169.254.10.4. What does that tell you?", a: ["It got no DHCP lease (APIPA)", "It has a static IP", "It is on the guest VLAN", "DNS is down"], why: "Windows picks a 169.254 address when no DHCP server answers." },
  { q: "How many usable hosts fit in a /26?", a: ["62", "64", "30", "126"], why: "2^6 = 64 addresses, minus network and broadcast = 62." },
  { q: "255.255.255.0 is the same as…", a: ["/24", "/16", "/25", "/32"], why: "24 bits set to 1." },
  { q: "What does DNS do?", a: ["Turns names into IP addresses", "Hands out IP addresses", "Encrypts traffic", "Routes between VLANs"], why: "DHCP hands out addresses; DNS resolves names." },
  { q: "Port 3389 is used by…", a: ["Remote Desktop (RDP)", "HTTPS", "SSH", "DNS"], why: "443 is HTTPS, 22 SSH, 53 DNS, 3389 RDP." },
  { q: "Which command shows each hop to a destination on Windows?", a: ["tracert", "ping -t", "nslookup", "arp -a"], why: "tracert lists every router along the path." },
  { q: "What separates broadcast domains?", a: ["A router (or VLANs)", "A hub", "An unmanaged switch", "A patch panel"], why: "Routers don't forward broadcasts; VLANs split a switch into separate domains." },
  { q: "A leaver's mail must be kept. What do you do with the account?", a: ["Disable it and move it to the Leavers OU", "Delete it straight away", "Leave it enabled", "Reset the password and share it with the manager"], why: "Disabled keeps the data and blocks logon. Delete later per policy." }
];

/* ---------- Stage 3: Systems admin ---------- */
const exam3 = [
  { q: "Which command shows free space per filesystem?", a: ["df -h", "du -sh", "free -m", "ls -lh"], why: "df = disk free per filesystem. du measures folders." },
  { q: "Where do you read a systemd service's logs?", a: ["journalctl -u <service>", "cat /etc/passwd", "systemctl enable", "dmesg only"], why: "journalctl -u nginx shows that unit's log." },
  { q: "systemctl enable nginx does what?", a: ["Starts nginx automatically at boot", "Starts nginx right now", "Installs nginx", "Opens port 80"], why: "enable = at boot. start = now. You often want both." },
  { q: "The 3-2-1 backup rule:", a: ["3 copies, 2 different media, 1 offsite", "3 servers, 2 disks, 1 tape", "Back up 3 times a day", "Keep 3 days, 2 weeks, 1 month"], why: "And test restores. An untested backup is a hope, not a backup." },
  { q: "chmod 640 on a file gives…", a: ["Owner read/write, group read, others nothing", "Everyone read", "Owner execute only", "Group write"], why: "6 = rw, 4 = r, 0 = none, for owner, group, others." },
  { q: "You deleted a 30 GB log but df still shows the disk full. Why?", a: ["A process still holds the deleted file open", "df caches results for an hour", "rm only works after reboot", "The disk is broken"], why: "Space is freed when the last handle closes. Truncate instead, or restart the process." },
  { q: "Safest way to roll out an OS patch to 200 servers?", a: ["Test in staging, then roll out in waves with a rollback plan", "All at once on Friday evening", "Never patch", "Let each server update itself"], why: "Staged rollouts limit the blast radius." },
  { q: "Why prefer SSH keys over passwords?", a: ["Keys can't be guessed or brute-forced like passwords", "Keys are shorter to type", "Passwords don't work over SSH", "Keys need no protection"], why: "And you can disable password logins altogether." }
];

/* ---------- Stage 4: Support lead ---------- */
const dispatch = {
  skills: { hw: "Hardware", acc: "Accounts", net: "Network", lin: "Servers" },
  techs: [
    { n: "Noor", sk: { hw: 3, acc: 2, net: 1, lin: 1 }, load: 1 },
    { n: "Daan", sk: { hw: 1, acc: 1, net: 3, lin: 2 }, load: 2 },
    { n: "Priya", sk: { hw: 1, acc: 2, net: 2, lin: 3 }, load: 1 },
    { n: "Sam", sk: { hw: 2, acc: 3, net: 1, lin: 1 }, load: 0 }
  ],
  tickets: [
    { p: "P1", s: "net", t: "Core switch in building B is dropping packets" },
    { p: "P3", s: "acc", t: "New hire needs a mailbox and groups" },
    { p: "P2", s: "lin", t: "Backup job failed twice on the file server" },
    { p: "P4", s: "hw", t: "Replace the worn keyboard at reception", train: true },
    { p: "P1", s: "lin", t: "Customer portal returns 502 errors" },
    { p: "P3", s: "net", t: "Rotate the guest Wi-Fi password", train: true },
    { p: "P2", s: "hw", t: "Five Sales laptops won't charge after a dock firmware update" },
    { p: "P3", s: "acc", t: "Set up shared mailbox permissions for Legal" }
  ]
};

const incident = [
  { s: "09:12. Monitoring: the VPN gateway is down. 400 remote staff can't connect and the helpdesk phones are lighting up.",
    c: [{ t: "Declare a major incident, open a bridge call and act as incident commander", p: 20, f: "Right. Someone has to coordinate: fixers fix, you run the incident." },
        { t: "Log into the gateway and start fixing it yourself", p: 5, f: "Hands-on feels productive, but now nobody is coordinating or talking to users." },
        { t: "Wait 15 minutes to see if it comes back", p: 0, f: "400 people idle for 15 minutes, and nobody knows anything is being done." }] },
  { s: "09:20. The bridge is open. Users keep calling to ask what's going on.",
    c: [{ t: "Post on the status page and Teams: \"We know about the VPN outage, next update 09:45\"", p: 20, f: "Short, honest, with a time for the next update. Calls drop off." },
        { t: "Email everyone a detailed technical explanation", p: 8, f: "Too much detail and no next-update time. Calls keep coming." },
        { t: "Say nothing until it's fixed", p: 0, f: "Silence makes people assume nobody is on it." }] },
  { s: "09:31. Network team: the gateway got a firmware update last night. The logs show crashes since then.",
    c: [{ t: "Roll back to the previous known-good firmware", p: 20, f: "Restore service first, investigate later." },
        { t: "Debug the new firmware live with the vendor", p: 8, f: "Interesting, but users stay offline while you learn." },
        { t: "Keep rebooting the gateway", p: 2, f: "It crashes again within minutes each time." }] },
  { s: "10:05. Rollback done. Test users can connect again.",
    c: [{ t: "Confirm with a sample of users, send a resolved update and keep watching for 30 minutes", p: 20, f: "Verified before declaring victory." },
        { t: "Close the incident right away", p: 8, f: "It worked for the test users. You hope it works for everyone." }] },
  { s: "Next day. What happens with the incident?",
    c: [{ t: "Run a blameless post-incident review: timeline, root cause, actions like staged firmware rollouts", p: 20, f: "Fix the process, not the person. That prevents a repeat." },
        { t: "Find who ran the update and write them up", p: 0, f: "Blame teaches people to hide mistakes next time." },
        { t: "Skip it, it's fixed", p: 3, f: "Then the same firmware rollout breaks it again next quarter." }] }
];

const phishing = [
  { from: "IT Helpdesk <it-support@contoso-helpdesk.com>", subj: "Your mailbox is full: verify within 24 hours", body: "Your mailbox has reached its limit. Verify your account now or lose incoming mail.", link: "http://contoso-helpdesk.com.verify-login.ru/owa", v: "Phishing", why: "Look-alike domain, urgency, and the link really goes to verify-login.ru." },
  { from: "Payroll <payroll@contoso.com>", subj: "November payslips are available", body: "Your payslip is ready in the HR portal. Sign in as usual.", link: "https://hr.contoso.com/payslips", v: "Legit", why: "Internal sender, expected message, link to the known HR portal, no pressure." },
  { from: "Dirk van Leeuwen CEO <ceo.contoso@gmail.com>", subj: "Are you at your desk?", body: "I need you to buy gift cards for a client today. Keep it quiet, I'll explain later.", link: "", v: "Phishing", why: "CEO fraud: free webmail address, secrecy, gift cards." },
  { from: "Microsoft 365 Message center <no-reply@microsoft.com>", subj: "Planned maintenance: Exchange Online", body: "Planned maintenance for your tenant on Saturday 02:00 to 04:00 UTC. No action needed.", link: "https://admin.microsoft.com", v: "Legit", why: "Real domain, no action asked, links to the real admin portal." },
  { from: "Accounts <invoices@northwind-supplies.com>", subj: "Updated bank details for our invoices", body: "Please use our new bank account for all payments from today. The old account is closed.", link: "", v: "Phishing", why: "Changed bank details by email is the classic invoice fraud, even from a known supplier whose mailbox may be hacked. Verify by phone on a known number." },
  { from: "Parcel service <track@parcel-track-delivery.info>", subj: "Your parcel is on hold", body: "Pay a €1.99 customs fee to release your parcel.", link: "http://parcel-track-delivery.info/pay", v: "Phishing", why: "Tiny fee to harvest card details, from an odd domain." }
];

const exam4 = [
  { q: "Incident vs problem:", a: ["An incident restores service; a problem finds and removes the root cause", "They are the same", "A problem is a big incident", "Incidents are for hardware, problems for software"], why: "Fix it now (incident), make sure it doesn't come back (problem)." },
  { q: "During a major incident, the first goal is…", a: ["Restore service and keep people informed", "Find who caused it", "Write the root cause report", "Order new hardware"], why: "Root cause comes after service is back." },
  { q: "Why change management?", a: ["To reduce the risk of changes breaking things, with review and a rollback plan", "To slow everything down", "To log who to blame", "Only for auditors"], why: "Most outages start with a change." },
  { q: "Shift-left means…", a: ["Moving fixes closer to the user: self-service, L1 and knowledge articles", "Working earlier shifts", "Escalating faster", "Moving staff to the left desk"], why: "Cheaper and faster for everyone." },
  { q: "A known error is…", a: ["A problem with a documented root cause and workaround", "Any user mistake", "An error code from Windows", "A closed ticket"], why: "Documented so L1 can apply the workaround straight away." },
  { q: "A blameless post-incident review exists to…", a: ["Learn and improve the system without punishing people", "Avoid writing anything down", "Protect senior staff", "Replace the change process"], why: "People only report honestly when they feel safe." },
  { q: "Mean time to resolve (MTTR) measures…", a: ["Average time from report to fix", "Average call length", "Time to first response", "Time between outages"], why: "Track it alongside first-response time and CSAT." },
  { q: "Your team keeps breaching P3 SLAs on Mondays. Best first move?", a: ["Look at the data: volume, ticket types and staffing on Mondays", "Shorten the SLA", "Tell the team to work faster", "Stop logging tickets on Mondays"], why: "Measure first, then fix the cause: staffing, a recurring fault, or a missing knowledge article." }
];

/* ---------- Stages ---------- */
const stages = [
  { name: "Foundations", role: "Bench tech", blurb: "Learn what's inside the box. Build a PC, know every part, fix dead machines on the bench.",
    cert: "Bench Cert", realCert: "CompTIA A+ (Core 1)",
    real: [{ t: "PC Building Simulator 2", d: "relaxed hardware practice" }, { t: "Professor Messer A+ videos", d: "free course", u: "https://www.professormesser.com" }, { t: "Take apart an old PC", d: "nothing beats real screws" }],
    jobs: [
      { id: "build", kind: "build", title: "Build a workstation", intro: "A customer ordered a new office PC. Fit every part in a working order, then get it to boot." },
      { id: "parts", kind: "quiz", title: "Know your parts", intro: "Eight quick questions every bench tech should answer without thinking.", items: partsQuiz },
      { id: "bench", kind: "trouble", title: "Bench repairs", intro: "Three broken machines on your bench. Investigate before you replace anything. Every minute and every wrong part counts.", cases: benchCases }
    ], exam: exam0 },
  { name: "Helpdesk", role: "L1 analyst", blurb: "Tickets, priorities and people. Triage fast, fix what L1 can fix, escalate what it can't.",
    cert: "Service Desk Cert", realCert: "CompTIA A+ (Core 2)",
    real: [{ t: "IT Specialist Simulator", d: "tickets, SLAs, career path", u: "https://store.steampowered.com/app/3266090/" }, { t: "Service Desk Sim", d: "ticket triage under pressure", u: "https://store.steampowered.com/app/4851960" }, { t: "HelpDesk Hero", d: "quick helpdesk rounds", u: "https://treedoggames.itch.io/helpdesk-hero" }],
    jobs: [
      { id: "triage", kind: "classify", title: "Triage drill", intro: "Eight tickets just came in. Give each a priority and send it to the right place.", items: triageItems, fields: triageFields, render: "ticket" },
      { id: "skills", kind: "quiz", title: "Customer skills", intro: "Half of support is how you talk to people. Pick the best response.", items: skillsQuiz },
      { id: "shift", kind: "shift", title: "Live shift", intro: "Your first real shift. Tickets arrive while you work and each SLA clock is ticking. Set the priority, investigate, fix or escalate, then write the note." }
    ], exam: exam1 },
  { name: "Desktop support", role: "L2 technician", blurb: "The command line, networks and the directory. The work L1 can't finish lands with you.",
    cert: "Network Cert", realCert: "CompTIA Network+",
    real: [{ t: "OverTheWire Bandit", d: "free Linux command-line wargame", u: "https://overthewire.org/wargames/bandit/" }, { t: "Cisco Packet Tracer", d: "network simulator", u: "https://www.netacad.com/cisco-packet-tracer" }, { t: "Hyper-V home lab", d: "Windows Server trial with Active Directory, on your own PC" }],
    jobs: [
      { id: "wargame", kind: "shell", mode: "linux", title: "Terminal wargame", intro: "Five levels. Each hides a password somewhere in a Linux home folder. Find it and submit it.", scen: wargame },
      { id: "netlab", kind: "shell", mode: "win", title: "Network lab", intro: "Three users, three network faults. Diagnose them from the Windows command prompt.", scen: netLab },
      { id: "ad", kind: "ad", title: "Directory admin", intro: "Six requests in the queue for the user directory. Do each one properly. Not every request should be granted." }
    ], exam: exam2 },
  { name: "Systems admin", role: "L3 engineer", blurb: "Broken servers, no playbook. Read the logs, find the cause, fix it under time pressure.",
    cert: "Systems Cert", realCert: "CCNA or Microsoft Azure Administrator",
    real: [{ t: "SadServers", d: "fix real broken Linux servers", u: "https://sadservers.com" }, { t: "SysAdmin Odyssey", d: "sysadmin sandbox (upcoming)", u: "https://store.steampowered.com/app/1794240" }, { t: "Grow the home lab", d: "backups, monitoring and scripts" }],
    jobs: [
      { id: "srv-disk", kind: "shell", mode: "srv", srv: "disk", title: "Shop is down", intro: "web01 serves the web shop and it stopped responding. Par time 6 minutes." },
      { id: "srv-port", kind: "shell", mode: "srv", srv: "port", title: "nginx won't start", intro: "After a reboot, nginx on web02 refuses to start. Par time 5 minutes." },
      { id: "srv-perm", kind: "shell", mode: "srv", srv: "perm", title: "Billing crashed", intro: "The billing service on app01 crashes right after start. Par time 6 minutes." }
    ], exam: exam3 },
  { name: "Support lead", role: "Team lead", blurb: "Now you run the desk: who works on what, what happens when everything breaks, and keeping the company safe.",
    cert: "Service Management Cert", realCert: "ITIL 4 Foundation",
    real: [{ t: "TryHackMe", d: "security basics, hands-on", u: "https://tryhackme.com" }, { t: "ITIL 4 Foundation", d: "service management framework" }, { t: "Coach someone", d: "teaching locks in what you know" }],
    jobs: [
      { id: "dispatch", kind: "dispatch", title: "Dispatch board", intro: "Eight tickets, four technicians. Match skills to priorities, spread the load and give juniors room to grow." },
      { id: "incident", kind: "story", title: "Major incident", intro: "The VPN is down for 400 people and you are in charge.", nodes: incident },
      { id: "phish", kind: "classify", title: "Phishing triage", intro: "Users reported six emails. Decide which are real and which are attacks.", items: phishing, fields: [{ key: "v", label: "Verdict", opts: ["Legit", "Phishing"] }], render: "mail" }
    ], exam: exam4 }
];

return { ranks, stages, buildParts, buildAfter, shiftTickets, adSetup, dispatch };
})();
