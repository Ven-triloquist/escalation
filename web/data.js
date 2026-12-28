// Escalation: all game content. Every person, company, domain and address here is fictional
// (Contoso is Microsoft's own sample company name).
window.GAME = (() => {

const ranks = ["Trainee", "Helpdesk analyst (L1)", "Desktop support (L2)", "Junior admin (L3)", "Support lead", "Administrator", "Full administrator"];

/* ---------- Stage 0: Foundations ---------- */
const buildParts = [
  { id: "standoffs", what: "small brass pillars under the board.", label: "Standoffs", needs: [], tip: "They keep the board off the metal case. Without them the board can short out and die." },
  { id: "cpu", what: "the chip that does the work.", label: "CPU", needs: [], tip: "Line up the gold triangle with the socket mark. It drops in with zero force." },
  { id: "paste", what: "helps the heat get out of the CPU.", label: "Thermal paste", needs: ["cpu"], why: "The paste goes on the CPU, so the CPU has to be in first.", tip: "A pea-sized dot is enough. Pressure spreads it." },
  { id: "cooler", what: "keeps the CPU cool.", label: "CPU cooler", needs: ["paste"], why: "Paste first. A cooler without paste lets the CPU hit 100 °C in seconds.", tip: "Tighten the screws crosswise, a few turns each." },
  { id: "ram", what: "the short-term memory.", label: "RAM, 2 sticks", needs: [], tip: "Push until both latches click.", choice: { q: "You have two sticks and four slots. Tap the two slots you would use.", why: "Use slots 2 and 4. The board calls them A2 and B2. That way both sticks work together, which is faster." } },
  { id: "m2", what: "keeps Windows and your files.", label: "M.2 SSD", needs: [], tip: "Insert at 30°, press down, fix with the small screw." },
  { id: "board", what: "connects all the parts.", label: "Mount motherboard", needs: ["standoffs", "cpu", "cooler", "ram", "m2"], why: "Fit the CPU, cooler, RAM and M.2 while the board is on the bench, and put standoffs in the case first. Inside the case it is cramped and risky.", tip: "First the I/O shield, the metal plate around the ports at the back. Then screw the board onto the standoffs." },
  { id: "psu", what: "feeds every part.", label: "Power supply", needs: [], tip: "Does the case have air holes in the bottom? Then its fan faces down." },
  { id: "gpu", what: "makes the picture.", label: "Graphics card", needs: ["board"], why: "The graphics card plugs into the motherboard's PCIe slot, so the board must be mounted.", tip: "Take the metal covers off the back of the case first. Then push the card into the long slot at the top, called PCIe x16, until it clicks." },
  { id: "cables", what: "bring the power to where it's needed.", label: "Connect cables", needs: ["board", "psu", "gpu"], why: "Cables run from the PSU to the board and the GPU. All three must be in place.", tip: "24-pin to the board, 8-pin to the CPU, PCIe power to the GPU." },
  { id: "power", what: "the moment of truth.", label: "Power on", needs: ["standoffs", "cpu", "paste", "cooler", "ram", "m2", "board", "psu", "gpu", "cables"], why: "Not everything is installed yet. Check the parts tray.", tip: "Fans spin. Now watch the debug LEDs." }
];
// After power on: one scenario per build, a symptom and two questions about it.
const buildAfter = [
  { sym: "Power on. Fans spin, the screen stays black and the DRAM debug LED is lit.", see: "dram", qs: [
      { q: "Fans spin, but the screen stays black and the motherboard's DRAM debug LED stays lit. Most likely cause?", a: ["A RAM stick is not fully seated", "The power supply is dead", "Windows is corrupted", "The graphics driver is missing"], why: "The memory isn't making contact. Take both sticks out and push them back until both clips click. A dead power supply wouldn't spin the fans, and Windows and drivers load much later." },
      { q: "It boots into BIOS. Your RAM is rated 6000 MT/s but shows 4800. What do you turn on?", a: ["XMP / EXPO memory profile", "Secure Boot", "Fast Boot", "CSM legacy mode"], why: "RAM runs at a safe default speed until you enable its XMP (Intel) or EXPO (AMD) profile." }
    ] },
  { sym: "Power on. Fans spin, the screen stays black and the CPU debug LED is lit.", see: "cpu", qs: [
      { q: "Fans spin, the screen stays black and the CPU debug LED stays lit. Check this first:", a: ["The 8-pin CPU power cable", "The RAM latches", "The monitor's input source", "The Windows installer"], why: "The CPU LED means the board can't start the processor. On a new build the usual cause is the 8-pin EPS cable: the CPU power cable at the top left of the board, which is easy to forget." },
      { q: "It now boots into BIOS. Where do you check that the CPU cooler works?", a: ["The hardware monitor page", "The boot order page", "The Secure Boot page", "The memory profile page"], why: "The hardware monitor shows CPU temperature and fan speed. Idle in BIOS you expect roughly 30 to 50 °C and a spinning CPU fan." }
    ] },
  { sym: "Power on. Fans spin, the debug LEDs go out, but the monitor says No signal.", see: "video", qs: [
      { q: "The monitor cable is in the HDMI port next to the USB ports on the back. Most likely cause?", a: ["Video comes from the graphics card", "The HDMI cable is the wrong version", "The monitor needs a driver first", "HDMI only works once Windows loads"], why: "With a graphics card fitted, most boards switch off their own video output, and many CPUs have no graphics at all. Plug the monitor into the card." },
      { q: "Windows starts. Device Manager lists Microsoft Basic Display Adapter. What next?", a: ["Install the GPU maker's driver", "Replace the graphics card", "Flash the motherboard BIOS", "Move the card to another slot"], why: "The basic adapter is Windows' fallback driver, with limited refresh rates and no proper 3D acceleration. The card works, it just needs its own driver." }
    ] },
  { sym: "Power on. The BIOS logo appears, then: No bootable device found.", see: "boot", qs: [
      { q: "A brand new build shows No bootable device found after the logo. Most likely cause?", a: ["Windows isn't installed yet", "The CPU is overheating", "A RAM stick is not seated", "The PSU is too weak for the GPU"], why: "The hardware passed POST and the firmware found nothing to start. A new SSD is empty until you install Windows." },
      { q: "You plug in a Windows USB installer. How do you start from it without changing settings?", a: ["Press the boot menu key", "Turn on CSM legacy mode", "Disable Secure Boot first", "Clear the CMOS settings"], why: "Most boards offer a key such as F8, F11 or F12 at startup for a one-time boot menu. Windows 11 installs fine with UEFI and Secure Boot left on." }
    ] }
];

const partsQuiz = [
  { q: "Which part keeps your files when the power is off?", a: ["SSD", "RAM", "CPU cache", "GPU memory"], why: "Storage (SSD or HDD) is non-volatile. RAM, cache and VRAM lose everything without power." },
  { q: "What does POST do?", a: ["Checks the hardware before the OS loads", "Loads Windows from the boot drive", "Checks the disk for damaged files", "Tests the drivers while Windows loads"], why: "Power-On Self-Test: the firmware checks CPU, memory and video before handing over to the bootloader." },
  { q: "A laptop battery is visibly swollen. What now?", a: ["Power off, stop using it, replace it and recycle it as hazardous waste", "Use it on the charger only, until the new battery is there", "Take it out, let it cool down and put it back when it's flat again", "Set a charge limit of 80% so it swells no further, and order a new one"], why: "Swollen lithium cells can catch fire. Never puncture or charge them." },
  { q: "Which cable carries digital video and audio together?", a: ["HDMI", "VGA", "DVI", "SATA"], why: "HDMI (and DisplayPort) carry both. VGA is analogue video only, DVI is made for the picture and SATA is for disks." },
  { q: "An 80 Plus Gold label on a power supply tells you…", a: ["How efficient it is", "Its highest wattage", "That it is modular", "How quiet it is"], why: "80 Plus is an efficiency rating: Gold wastes less energy as heat than Bronze." },
  { q: "You are about to touch bare components. What protects them?", a: ["A grounded anti-static wrist strap", "Thick rubber gloves without holes", "Shoes with thick rubber soles", "A wooden table with a dry cloth"], why: "Static discharge can kill chips without a visible spark. Ground yourself." },
  { q: "An NVMe SSD talks to the computer over…", a: ["PCIe lanes via the M.2 slot", "SATA lanes via the M.2 slot", "A SATA cable to the board", "The USB controller of the chipset"], why: "NVMe uses PCIe, which is why it is several times faster than SATA. Some M.2 drives use SATA, but those aren't NVMe." },
  { q: "Which RAID level mirrors two disks?", a: ["RAID 1", "RAID 0", "RAID 5", "RAID 6"], why: "RAID 1 writes the same data to both disks. RAID 0 stripes with no redundancy." },
  { q: "Which power connector feeds the CPU?", a: ["8-pin EPS 12V (4+4)", "24-pin ATX main (20+4)", "6+2-pin PCIe power", "SATA power cable"], why: "The 8-pin EPS cable plugs in at the top left of the board and feeds the CPU's voltage regulators. Without it most boards won't start the CPU." },
  { q: "Which motherboard form factor is the smallest of these?", a: ["Mini-ITX", "microATX", "ATX", "E-ATX"], why: "Mini-ITX is 17 by 17 cm with one PCIe slot. microATX is bigger, ATX is the full-size standard and E-ATX is larger still." },
  { q: "Which memory module fits most laptops with replaceable RAM?", a: ["SO-DIMM", "DIMM", "SIMM", "M.2"], why: "SO-DIMM (small outline DIMM) is the short laptop version. Desktop DIMMs are longer and won't fit. Many thin laptops have RAM soldered on." },
  { q: "Will a DDR5 stick fit in a DDR4 slot?", a: ["No, the notch is elsewhere", "Yes, but it runs at DDR4 speed", "Yes, after a BIOS update", "No, the stick is longer"], why: "Each DDR generation has its notch in a different position, so the wrong type won't go in, even though both sticks are the same length. Never force it." },
  { q: "What does the coin cell battery on a motherboard keep alive?", a: ["The clock and firmware settings", "The memory while the PC sleeps", "The keys stored in the TPM", "The card for Wake-on-LAN"], why: "The CR2032 cell powers the real-time clock and the settings memory. When it dies, the date and BIOS settings reset every time the PC loses power." },
  { q: "A CPU that gets too hot will first…", a: ["Lower its clock speed", "Shut the PC down", "Switch off half its cores", "Hand its work to the GPU"], why: "That is thermal throttling. If it still gets hotter, the system shuts down to protect itself." },
  { q: "An inkjet prints faint pages with thin white lines. Try this first:", a: ["Run a head cleaning cycle", "Replace the fuser unit", "Replace the imaging drum", "Reinstall the print driver"], why: "Dried ink clogs the nozzles, and a cleaning cycle from the printer menu usually clears them. Inkjets have no fuser or drum." },
  { q: "A receipt printer feeds blank slips. The paper roll is in. Likely cause?", a: ["The roll is in upside down", "The toner cartridge is empty", "The ink cartridge has dried", "The fuser has not warmed up"], why: "Direct thermal printers use no ink or toner. Heat darkens a coating on one side of the paper, so a roll loaded the wrong way prints blank." },
  { q: "Which Windows shortcut switches between laptop screen, projector or both?", a: ["Windows + P", "Windows + D", "Windows + L", "Windows + Tab"], why: "Windows + P opens the Project menu: PC screen only, Duplicate, Extend or Second screen only." },
  { q: "On a phone or tablet, the digitizer is the part that…", a: ["Senses your touches", "Draws the image you see", "Controls battery charging", "Stores photos and apps"], why: "The digitizer is the touch layer over the display. When it cracks, the image can look fine while touch stops working in places." },
  { q: "Which display type needs no backlight because each pixel makes its own light?", a: ["OLED", "IPS LCD", "TN LCD", "VA LCD"], why: "All LCD panels (IPS, TN, VA) need a backlight. OLED pixels emit their own light, so black pixels are simply off." },
  { q: "Wi-Fi 6 is the name for which standard?", a: ["802.11ax", "802.11ac", "802.11n", "802.11g"], why: "Wi-Fi 4 is 802.11n, Wi-Fi 5 is 802.11ac and Wi-Fi 6 is 802.11ax. Wi-Fi 6E adds the 6 GHz band." },
  { q: "Which USB connector plugs in either way up?", a: ["USB-C", "USB-A", "Micro-USB", "Mini-USB"], why: "USB-C is symmetrical. It also carries charging (Power Delivery), video and Thunderbolt on ports that support them." },
  { q: "What does a fully modular power supply let you do?", a: ["Fit only the cables you need", "Deliver more watts at peak load", "Run silently without a fan", "Skip the 24-pin motherboard cable"], why: "Fewer loose cables means better airflow and a tidier case. Wattage and efficiency are separate specs." },
  { q: "Which connector is on a normal Ethernet patch cable?", a: ["RJ45", "RJ11", "BNC", "DB-9"], why: "RJ45 has 8 pins. RJ11 is the smaller phone plug, BNC is for coax and DB-9 is an old serial port." },
  { q: "Which drive must not be bumped while it runs because it has moving parts?", a: ["HDD", "NVMe SSD", "SATA SSD", "USB stick"], why: "A hard disk has spinning platters and a read head that floats just above them. A knock can crash the head into the platter. SSDs have no moving parts." }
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
      { t: "Flip the PSU switch to I and press power", cost: 1, ok: true, needs: [2], needMsg: "Right fix, but nothing you checked showed the cause. Look at the back of the PC first next time.", r: "It boots. Total fix: one switch." },
      { t: "Hold the power button for 30 seconds, then try again", cost: 1, r: "Nothing happens. No power reaches the PC at all." },
      { t: "Replace the power supply, as it gives no power", cost: 20, r: "The new PSU doesn't help either. Wasted part." }
    ] },
  { title: "Hot, slow laptop", who: "Sales laptop", report: "My laptop is super slow and the fan is screaming. It gets really hot on my lap.", par: 8,
    checks: [
      { t: "Open Task Manager", cost: 2, r: "CPU use is 30% and no single process stands out. Memory 55%." },
      { t: "Read the temperatures with a hardware monitor", cost: 3, r: "CPU at 98 °C and throttling to 0.8 GHz." },
      { t: "Look at the air vents with a torch", cost: 2, r: "The intake grille is packed with dust and fluff." }
    ],
    fixes: [
      { t: "Clean the vents and fan", cost: 6, ok: true, needs: [2], needMsg: "Right fix, but nothing you checked showed why it gets hot. Look at the outside of the laptop first next time.", r: "Temperatures drop to 68 °C and the clock speed recovers. Fast again." },
      { t: "Add more memory, so Windows has more room", cost: 20, r: "Memory was never the bottleneck. Still hot and slow." },
      { t: "Set the power plan to Best performance", cost: 2, r: "The fan screams even louder and it still slows down." }
    ] },
  { title: "Beeps after an upgrade", who: "Design workstation", report: "I added more memory myself. Now it beeps and the screen stays black.", par: 6,
    checks: [
      { t: "Listen to the beep pattern", cost: 1, r: "Repeating long beeps. On this board that is a memory error." },
      { t: "Open the side panel and look at the new stick", cost: 2, r: "The new stick sits at an angle and one latch is open." },
      { t: "Check the monitor cable", cost: 1, r: "Connected to the graphics card. Fine." }
    ],
    fixes: [
      { t: "Reseat the new RAM stick until both latches click", cost: 2, ok: true, needs: [[0, 1]], needMsg: "Right fix, but nothing you checked pointed at a part. Listen to the PC or look inside first next time.", r: "One short beep and it boots. 32 GB detected." },
      { t: "Update the BIOS so it knows the new memory", cost: 15, r: "Risky, and the beeps stay." },
      { t: "Restart it a few times, as new memory needs to get used to the board", cost: 1, r: "The same long beeps every time." }
    ] },
  { title: "Plugged in, not charging", who: "Priya's laptop, Marketing", report: "The battery icon says plugged in, not charging. The battery keeps going down during the day.", par: 4, checks: [
      { t: "Read the label on the charger", cost: 1, r: "5 V, 3 A, 15 W. It is a phone charger. The laptop needs a 65 W USB-C Power Delivery charger." },
      { t: "Check battery health in the firmware", cost: 3, r: "Battery health 91%. The battery is fine." },
      { t: "Try the other USB-C port", cost: 1, r: "Same message on both ports." }
    ], fixes: [
      { t: "Swap in a 65 W USB-C PD charger", cost: 2, ok: true, needs: [0], needMsg: "Right fix, but nothing you checked showed the cause. Read the labels on the parts first next time.", r: "It charges at once. The phone charger goes back to her phone." },
      { t: "Replace the battery with a new original one", cost: 30, r: "New battery, same message. Wasted part." },
      { t: "Reinstall the battery driver in Device Manager", cost: 1, r: "Same message after a restart." }
    ] },
  { title: "Black line on every page", who: "Fabrikam shared printer, Finance", report: "Every page has a thin black line down the left side, even simple letters.", par: 10, checks: [
      { t: "Print the printer's own configuration page", cost: 2, r: "The line is on that page too, so it is not the PC or the driver." },
      { t: "Pull out the toner cartridge and look at the drum", cost: 3, r: "A thin scratch runs around the drum, lined up with the line on the page. Someone cleared a jam with a paperclip." },
      { t: "Check the driver version on the PC", cost: 2, r: "Up to date." }
    ], fixes: [
      { t: "Replace the toner cartridge, which has the drum built in", cost: 5, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed which part makes the line. Look inside the printer first next time.", r: "Clean pages. The scratched drum was leaving toner on the same spot every turn." },
      { t: "Replace the fuser, the hot part that presses the toner on the paper", cost: 30, r: "A bad fuser smears or leaves loose toner. The line is still there." },
      { t: "Run the cleaning page from the printer's menu", cost: 2, r: "The cleaning page comes out with the same line." }
    ] },
  { title: "Starts, but no signal", who: "Ahmed's CAD workstation", report: "We moved my PC to a new desk. It starts and the lights are on, but the screen says no signal.", par: 3, checks: [
      { t: "Check the monitor's input source", cost: 1, r: "Set to HDMI, and the cable is HDMI. Correct." },
      { t: "Look at the back of the PC", cost: 1, r: "The HDMI cable is in the motherboard's port next to the USB ports. The graphics card's ports are empty." },
      { t: "Listen at power on", cost: 1, r: "One short beep. POST passed." },
      { t: "Reseat the RAM", cost: 5, r: "No change. Still one short beep and no signal." }
    ], fixes: [
      { t: "Move the cable to the graphics card", cost: 1, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at the back of the PC first next time.", r: "The login screen appears. With a card fitted, the board's own video output stays off." },
      { t: "Swap the monitor for a spare one", cost: 15, r: "The new monitor also says no signal." },
      { t: "Replace the graphics card with a new one", cost: 30, r: "Still no signal with the new card. Wasted part." }
    ] },
  { title: "Ticking and slow", who: "Lotte's desktop, Accounts", report: "The PC makes a ticking sound and has been really slow. This morning it showed a warning about the disk at startup.", par: 25, checks: [
      { t: "Read the startup warning", cost: 1, r: "SMART status bad. Back up and replace the disk." },
      { t: "Read the SMART data with a disk tool", cost: 3, r: "1840 reallocated sectors and the count rises while you watch. The disk is dying." },
      { t: "Check where her files live", cost: 2, r: "Her Desktop and Documents are only on this disk. Nothing is on the file share." }
    ], fixes: [
      { t: "Copy her files off now, then fit a new SSD", cost: 20, ok: true, needs: [[0, 1]], needMsg: "Right fix, but nothing you checked proved which part is failing. Read what the PC reports about its parts first next time.", r: "All files saved. The new SSD is silent and fast." },
      { t: "Run chkdsk /r tonight to repair the bad sectors", cost: 45, r: "The long surface scan hammers the failing disk. It dies halfway and some files are lost." },
      { t: "Defragment the disk", cost: 10, r: "The ticking gets worse under the load, and more sectors fail. Her files are still not safe." }
    ] },
  { title: "Restarts during exports", who: "Joris's editing PC, Media", report: "Since I got the new graphics card, the PC restarts by itself when I export video. No blue screen, it just goes off.", par: 16, checks: [
      { t: "Watch temperatures during an export", cost: 3, r: "CPU 72 °C, GPU 70 °C right before the restart. Normal." },
      { t: "Look in Event Viewer", cost: 2, r: "Kernel-Power 41: the system lost power without shutting down. No crash dump." },
      { t: "Read the power supply label", cost: 1, r: "450 W. The new card's maker recommends at least 750 W." },
      { t: "Run a memory test", cost: 8, r: "No errors." }
    ], fixes: [
      { t: "Fit a power supply of 750 W", cost: 12, ok: true, needs: [2], needMsg: "Right fix, but nothing you checked showed the cause. Read the labels on the parts first next time.", r: "Three exports in a row, no restarts. The old PSU tripped its protection under full load." },
      { t: "Replace the motherboard", cost: 45, r: "Still restarts at the same moment. Wasted part." },
      { t: "Update the graphics driver to the newest version", cost: 5, r: "Same restart at the next export." }
    ] },
  { title: "Letters type as numbers", who: "Maria's laptop, HR", report: "Half my keyboard types numbers. When I type my name some letters come out as digits.", par: 3, checks: [
      { t: "Plug in a USB keyboard and type", cost: 2, r: "The USB keyboard types normally." },
      { t: "Look at the keyboard status lights", cost: 1, r: "The Num Lock light is on. This laptop has no separate number pad, so U, I, O, J, K, L and M double as number keys." },
      { t: "Check the Windows keyboard language", cost: 1, r: "English (US), as it should be." }
    ], fixes: [
      { t: "Press Fn + Num Lock to turn it off", cost: 1, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at the laptop itself first next time.", r: "Letters type as letters again." },
      { t: "Reinstall the keyboard driver", cost: 15, r: "Same result after a restart." },
      { t: "Replace the laptop keyboard", cost: 40, r: "The new keyboard types numbers too. Wasted part." }
    ] }
];

const exam0 = [
  {"q": "The order of good troubleshooting: identify the problem, set up a theory, then…", "a": ["Test the theory", "Make a plan of action", "Document the fix", "Escalate it"], "why": "Theory, test, plan, implement, verify, document. That is the CompTIA method, and most interviewers ask about it."},
  {"q": "You swapped a part and the PC works. What do you do before you hand it back?", "a": ["Test everything the user needs and write down the fix", "Write down the fix and hand it back for the user to test", "Check that Windows starts, then close the ticket", "Update the BIOS and all drivers, then hand it back"], "why": "Verify full function and document. A repair without a check is a guess."},
  { q: "Which memory is volatile?", a: ["RAM", "SSD", "Hard disk", "USB stick"], why: "RAM loses its contents without power." },
  { q: "What does thermal paste do?", a: ["Fills tiny gaps so heat moves from CPU to cooler", "Glues the cooler on, so it can't fall off the CPU", "Keeps electricity away from the metal of the CPU", "Stops dust from getting between CPU and cooler"], why: "Metal surfaces are never perfectly flat. Paste fills the air gaps." },
  { q: "What is a UPS for?", a: ["Keeping a system running through a short power cut, long enough to shut down safely", "Keeping a system running for days when the power is out, with no need to shut down", "Turning the power from the wall into the voltages that the parts in the case need", "Running the whole building on a diesel engine until the power company is ready"], why: "Uninterruptible Power Supply: battery backup and clean power." },
  { q: "The PC has to start from a USB stick with Windows on it. Where do you set that?", a: ["The boot order in the BIOS or UEFI", "Startup apps in Task Manager", "The USB ports in Device Manager", "The Boot tab in System Configuration"], why: "The BIOS or UEFI, the program that runs before Windows, decides which device the PC starts from. Task Manager and System Configuration only work once Windows is already running." },
  { q: "Which part draws the most power in a gaming PC?", a: ["Graphics card", "Processor (CPU)", "Motherboard", "Memory (RAM)"], why: "A modern GPU can draw several hundred watts. Size the PSU for it." },
  { q: "Laser printer: which part melts the toner onto the paper?", a: ["Fuser", "Drum", "Transfer roller", "Toner hopper"], why: "The fuser uses heat and pressure. That is why pages come out warm." },
  { q: "A laptop lists no Wi-Fi networks at all. Check this first:", a: ["Airplane mode or the wireless key", "The Wi-Fi password that was saved", "The channel or speed of the router", "The antenna wires behind the screen"], why: "Start with the cheapest, most likely cause." },
  { q: "A single pixel always shows red. That is a…", a: ["Stuck pixel", "Dead pixel", "Burn-in spot", "Backlight fault"], why: "A stuck pixel is a hardware fault in the panel and stays in one spot. A dead pixel stays black." },
  { q: "Which partition style does a UEFI system normally boot from?", a: ["GPT", "MBR", "NTFS", "FAT32"], why: "UEFI boots from a GPT disk with an EFI system partition. Legacy BIOS boots from MBR, which also limits disks to 2 TB. NTFS and FAT32 are file systems, not partition styles." },
  { q: "Laser printing: which step comes right after the laser exposes the drum?", a: ["Developing", "Fusing", "Charging", "Cleaning"], why: "The order is processing, charging, exposing, developing, transferring, fusing and cleaning. Developing puts toner on the spots the laser discharged." },
  { q: "A laser printer leaves the same mark at a fixed distance down every page. Suspect…", a: ["A damaged roller or drum", "A fuser that isn't hot enough", "A toner cartridge that is low or old", "A driver for another model"], why: "The gap between marks matches the circumference of the part that causes it. Measure it to find which roller or drum is damaged." },
  { q: "Which RAM feature detects and corrects single-bit errors, common in servers?", a: ["ECC", "XMP", "Dual channel", "Low CAS latency"], why: "Error-correcting code memory fixes single-bit errors on the fly. The board and CPU must support it." },
  { q: "Maximum length of a copper Ethernet run (Cat 5e or Cat 6) at 1 Gb/s?", a: ["100 m", "30 m", "300 m", "1 km"], why: "100 m including patch cables. For longer runs, put a switch in between or use fibre." },
  { q: "Which Wi-Fi band goes furthest through walls?", a: ["2.4 GHz", "5 GHz", "6 GHz", "60 GHz"], why: "Lower frequencies pass walls better but are slower and more crowded. 5 GHz and 6 GHz are faster at short range." },
  { q: "A laptop shows an image so dim you can only see it with a torch. Most likely cause?", a: ["The backlight has failed", "The graphics driver crashed", "The graphics memory is failing", "The digitizer is worn out"], why: "The panel still draws the image but nothing lights it from behind. On older CCFL screens the inverter is the usual culprit." },
  { q: "A PC has a 1000 W power supply. How much does it draw from the wall?", a: ["What the parts use, plus losses", "The full 1000 W while it's on", "1000 W at boot, then less", "What the parts use, minus losses"], why: "The rating is the maximum it can deliver. A 300 W load on a 90% efficient PSU pulls about 333 W from the wall." },
  { q: "Hyper-V won't start any virtual machine. Which firmware setting do you check?", a: ["Intel VT-x or AMD-V", "TPM 1.2 or TPM 2.0", "Fast Boot option", "XMP / EXPO profile"], why: "Hypervisors need the CPU's hardware virtualization extensions, which are often off by default in firmware." },
  { q: "Which component stores BitLocker keys in hardware?", a: ["TPM", "CMOS", "UEFI ROM", "SSD cache"], why: "The Trusted Platform Module holds encryption keys and checks the boot chain was not tampered with. Windows 11 requires TPM 2.0." },
  { q: "A passive DVI-D to VGA adapter gives no picture. Why?", a: ["DVI-D carries no analogue signal", "The VGA monitor wants a digital signal", "The adapter needs its own driver", "The resolution is too high for VGA"], why: "Passive VGA adapters need DVI-I, which has the analogue pins. DVI-D is digital only, so you need an active converter." },
  { q: "With a multimeter, what should a yellow wire on a PSU connector read?", a: ["+12 V", "+5 V", "+3.3 V", "-12 V"], why: "Yellow is +12 V, red is +5 V, orange is +3.3 V and black is ground. Readings far off point to a failing PSU." }
];

/* ---------- Stage 1: Helpdesk ---------- */
const triageItems = [
  { text: "The whole Finance floor can't open the shared drive. Month-end close is today.", p: "P1", r: "Server team", why: "A whole department is blocked on a deadline. High impact and high urgency. L1 confirms the scope, then escalates fast." },
  { text: "I forgot my password and now I'm locked out.", p: "P3", r: "Fix at L1", why: "One user, routine fix. Verify who they are, then unlock and reset." },
  { text: "I clicked a link in an email about my bank login and typed my work password.", p: "P2", r: "Security", why: "Compromised credentials are urgent. Security leads, and the password gets reset right away." },
  { text: "Can I get Visio installed? I need it next month.", p: "P4", r: "Fix at L1", why: "A standard software request with no urgency." },
  { text: "Printer on floor 3 says paper jam. Floor 2 printer works fine.", p: "P4", r: "Fix at L1", why: "There is a workaround (another printer), so impact is low." },
  { text: "Customer web shop is down. Orders are failing.", p: "P1", r: "Server team", why: "Customers and revenue are affected right now. Top priority." },
  { text: "Wi-Fi in meeting room B drops for a minute now and then. People in a meeting there reconnect and go on.", p: "P3", r: "Network team", why: "A few people at a time are held up, and Wi-Fi belongs to the Network team." },
  { text: "The CEO's laptop won't boot and the board meeting starts in 1 hour.", p: "P2", r: "Fix at L1", why: "One user, but the deadline is hard. Hand over a loaner laptop now and repair later." },
  { text: "Nobody in the Utrecht office can get online. Wired and Wi-Fi, all 60 desks.", p: "P1", r: "Network team", why: "A whole site can't work. Confirm the scope with a second caller, then raise a major incident with the Network team." },
  { text: "Lots of people say they get MFA prompts they didn't start, and two of them tapped Approve.", p: "P1", r: "Security", why: "P1, because more than one account is under attack right now. Security leads, and the approved sessions get revoked straight away." },
  { text: "The payroll system won't load for anyone in HR. Salaries must go to the bank by 14:00 today.", p: "P1", r: "Server team", why: "A business-critical system is down for a whole team with a hard deadline today." },
  { text: "Teams calls keep freezing for everyone on floor 4. Other floors are fine.", p: "P2", r: "Network team", why: "A whole floor is degraded but can still chat and phone. Many users, so it's urgent, but not a full outage." },
  { text: "My work laptop was stolen from my car last night. It had customer files on it.", p: "P2", r: "Security", why: "A possible data breach. Security checks encryption, wipes the device and revokes sessions. One user, but the risk is high." },
  { text: "The file server is really slow for everyone since this morning. Files open, but it takes a minute.", p: "P2", r: "Server team", why: "Everyone is affected but can still work. High impact, a workaround of sorts, so P2 for the Server team." },
  { text: "Outlook on my laptop doesn't show the Marketing shared mailbox anymore. I answer customers from there.", p: "P3", r: "Fix at L1", why: "One person is held up. You can repair this in Outlook yourself." },
  { text: "Excel crashes every time I open the budget sheet. Other files open fine.", p: "P3", r: "Fix at L1", why: "One user, part of their work blocked. L1 can try safe mode, add-ins and a repair first." },
  { text: "Since the switch in the HR corridor was replaced, two desks have no network on the wall port. Two people have to work somewhere else.", p: "P3", r: "Network team", why: "Two people are held up. The fault sits in the new switch, so the Network team fixes it." },
  { text: "How do I set an out of office reply in Outlook? I'm on leave from next week.", p: "P4", r: "Fix at L1", why: "A how-to question with no impact and no urgency. Answer it or send the KB article." },
  { text: "Can we get a second monitor for the new intern? She starts in three weeks.", p: "P4", r: "Fix at L1", why: "A standard request with plenty of lead time." },
  { text: "Could the canteen Wi-Fi reach the terrace too? Would be nice for summer.", p: "P4", r: "Network team", why: "A nice-to-have improvement. Nothing is broken, and only the Network team can plan new access points." }
];
// What every choice means stands on its button: nobody has to remember it from the lesson.
const prio = { P1: ["Critical", "Everyone, a whole department or all customers can't work, or several accounts are being broken into right now."], P2: ["High", "Many people work badly, one person has a hard deadline soon (a client, a meeting), or a security risk for one person."], P3: ["Normal", "One or a few people are held up, even if they can't work at all, but there is no deadline. It can wait its turn."], P4: ["Low", "A question, a wish, or a small thing with an easy way around it."] };
const triageFields = [
  { key: "p", label: "Priority: how many people, and how much hurry?", opts: ["P1", "P2", "P3", "P4"], near: true, name: Object.fromEntries(Object.entries(prio).map(([k, v]) => [k, `${k} ${v[0]}`])), say: Object.fromEntries(Object.entries(prio).map(([k, v]) => [k, v[1]])) },
  { key: "r", label: "Who solves it?", opts: ["Fix at L1", "Network team", "Server team", "Security"], say: { "Fix at L1": "You, at the service desk. L1 means level 1, the first line.", "Network team": "Network cables, switches, Wi-Fi and internet.", "Server team": "Shared drives, the web shop, payroll and other company programs.", Security: "Stolen, hacked, or a password in the wrong hands." } }
];

const skillsQuiz = [
  { q: "A user writes in all caps: THIS IS THE THIRD TIME MY EMAIL BROKE. Your first line?", a: ["\"I'm sorry this keeps happening. I'll take it from here and stay on it until it's fixed.\"", "\"That must be annoying. Please open a new ticket, so we can look at it again.\"", "\"Have you restarted your PC since the last time? That solves it for most people.\"", "\"The mail team handles this. I'll send your ticket on, and they will get in touch with you.\""], why: "Acknowledge and take ownership first. People calm down when someone owns the problem." },
  { q: "\"The internet is broken.\" Your best first question?", a: ["\"What are you trying to open, and what exactly do you see?\"", "\"Can you restart the router and tell me when it's back?\"", "\"Which browser do you use, and which version is it?\"", "\"How long have you had this PC, and who set it up?\""], why: "Find out the real symptom before you guess. It is often one website or one app." },
  { q: "Which ticket note is best?", a: ["Outlook prompted for password since yesterday's reset. Removed old credential in Credential Manager, signed in again, user confirmed mail works. Closed.", "Outlook kept asking for the password. Cleared all saved passwords, repaired Office and signed in again. User confirmed mail works. Closed.", "Outlook prompted for password since yesterday's reset. Removed old credential in Credential Manager and signed in again. Should work now. Closed.", "Outlook asks for a password. Restarted the PC twice, installed Office again and set up a new mail profile. User confirmed it works. Closed."], why: "Symptom, cause, action, confirmation. The next tech can follow it without asking anyone." },
  { q: "When may you close a ticket?", a: ["When the user confirms it works, or after the agreed no-response period", "When you've tested the fix yourself, or the user stops replying to you", "As soon as the fix is in place, or the user has had a message about it", "When the next team has picked it up, or the user stops calling about it"], why: "A fix isn't done until the user says it works. Closing early inflates numbers and annoys people." },
  { q: "It's beyond your access. What do you do?", a: ["Escalate with full notes and tell the user who has it and when to expect an update", "Escalate it to the right team, and let them ask the user for the details again", "Give the user the number of the right team, so they can explain it to them directly", "Keep the ticket until you've found the cause, and hand it over with the solution"], why: "A good escalation means nobody asks the user the same questions twice." },
  { q: "Before you take remote control of someone's screen…", a: ["Ask permission and say what you'll do", "Check the user's name and start the session", "Send an email that you'll connect today", "Ask for the password, in case it locks"], why: "Consent and transparency. People may have private things open." },
  { q: "A part takes three days to arrive. What do you tell the user?", a: ["\"It arrives Thursday. Here's a loan laptop until then.\"", "\"It's ordered. I'll let you know as soon as it comes in.\"", "\"The supplier has it. You can follow it in the ticket portal.\"", "\"It usually takes a few days. Can you work on your phone?\""], why: "Give a real date and a workaround. Vague promises lead to angry follow-up calls." },
  { q: "A manager asks you to install a game on his work laptop for his son. It's against policy.", a: ["\"Policy doesn't allow that, sorry. Anything for work, gladly.\"", "\"That's fine, as long as you remove it after the weekend.\"", "\"I need a ticket for that. Then I can install it this afternoon.\"", "\"I can't do it, but I can give you the rights to install it.\""], why: "Say no clearly and kindly, give the reason, and offer what you can do." },
  { q: "A director wants his new mouse set up right now. You're on a P1 outage call.", a: ["Say you're on an urgent outage and give him a time", "Set up the mouse first and then join the call again", "Put him on hold until the outage has been solved", "Make his ticket a P1 too and add it to the call"], why: "Priority follows impact, not job title. Being polite and giving a time keeps him on side." },
  { q: "A caller keeps swearing at you personally, even after you asked him to stop. Best move?", a: ["End the call calmly, log it and tell your lead", "Put him on hold until he has calmed down", "Let him finish, and then go on with the ticket", "Pass him on to a colleague he doesn't know yet"], why: "You don't have to take abuse. Warn once, end the call calmly, and make sure it's on record." },
  { q: "Her laptop crashed and she lost a two-hour report, right before a deadline. Your first words?", a: ["\"That's rotten timing. Let's check AutoRecover first.\"", "\"I'm sorry. What wasn't saved is gone, I'm afraid.\"", "\"That's annoying. First I'll find out why it crashed.\"", "\"I see. Do you save your work in OneDrive as a rule?\""], why: "Acknowledge the stress, then go straight to the thing most likely to help. Lessons can wait." },
  { q: "A user calls about a ticket a colleague closed. It's still broken. What do you do?", a: ["Read the notes, reopen it and follow it up yourself", "Ask your colleague to call her back when they're in", "Open a new ticket, and leave the old one as it is", "Send it straight to L2 as a fix that didn't work"], why: "Whoever picks up the phone owns the problem. The user shouldn't pay for handovers." },
  { q: "You've spent 40 minutes on an issue and the KB fix didn't work. Next step?", a: ["Escalate to L2 with your notes and what you tried", "Start again from the top and check every step twice", "Ask the user to call back when it happens again", "Install Windows again, which takes about an hour"], why: "Know when to stop. A clean handover beats another hour of guessing on the user's time." },
  { q: "You're connected remotely and need to restart the user's PC. What first?", a: ["Ask them to save their work and warn them first", "Close their programs for them, then restart it", "Restart it, and call them when it's back on", "Send them a chat message, then restart right away"], why: "No surprises. A restart without warning can cost someone an hour of unsaved work." },
  { q: "Which message to a non-technical user explains the fix best?", a: ["\"Your mail app had an old password saved. I removed it, so it works again.\"", "\"I cleared the cached credentials, so Outlook can authenticate again.\"", "\"The problem was on the client side. It's been resolved and the ticket is closed.\"", "\"Everything should work now. If not, please restart and call us again.\""], why: "Plain words: what was wrong and that it works now. Save the jargon for the ticket notes." },
  { q: "You promised an update by 15:00, but you have no news yet. What do you do?", a: ["Update them at 15:00 anyway with status and the next time", "Wait until there is real news, then call them right away", "Move the update to 17:00, when you probably know more", "Ask them at 15:00 whether it still doesn't work"], why: "A promised update is still kept when there's no news. Silence feels like nobody is on it." }
];

const shiftTickets = [
  {"title": "Word is read-only", "who": "Isa, new in Sales", "p": "P3", "report": "I started yesterday. Word opens my files but I can't type anything. It says something about a licence.", "checks": [{"t": "Look at the account in the admin centre", "cost": 2, "r": "No licence assigned. Usage location is empty."}, {"t": "Ask if Word on the web works", "cost": 1, "r": "The same: read-only."}], "fixes": [{"t": "Set the usage location and assign the licence", "cost": 2, "ok": true, "needs": [0], "needMsg": "Right fix, but nothing you checked showed the cause. Look at her account first next time.", "r": "After a new sign-in Word works, and the mailbox appears."}, {"t": "Reinstall Office and activate it again", "cost": 10, "r": "Fresh Office, same message. The account has no licence."}, {"t": "Let Isa work in Word on the web for the time being", "cost": 1, "r": "Word on the web is read-only too. It needs the same licence."}], "notes": ["New account had no licence. Set the usage location, assigned one, new sign-in. Word and mailbox work.", "Word was read-only for a new colleague in Sales. Solved it in the admin centre. Files can be edited again.", "Office was damaged on the new laptop. Installed it again and signed in. The user says that Word works now."]},
  {"title": "14 sign-in prompts last night", "who": "Rosa, HR", "p": "P2", "report": "My phone kept asking to approve a sign-in all night. At some point I tapped Approve so it would stop.", "checks": [{"t": "Open the sign-in log", "cost": 2, "r": "02:14: successful sign-in through an anonymous proxy, right after her approval."}, {"t": "Look at her mailbox rules", "cost": 2, "r": "A new rule forwards all mail to an outside address."}], "fixes": [{"t": "Reset the password, revoke sessions, remove the rule and alert security", "cost": 5, "ok": true, "needs": [0], "needMsg": "You acted without reading the sign-in log, so security doesn't know since when.", "r": "The attacker is out. Security takes over the investigation."}, {"t": "Explain that she must deny prompts she didn't start, and close the ticket", "cost": 1, "r": "Good advice, but too late. The attacker is still signed in and reads along."}, {"t": "Reset the password and let her choose a longer one, so it can't be guessed", "cost": 3, "r": "The forwarding rule still sends all her mail outside, and security knows nothing."}], "notes": ["User approved an unknown prompt at 02:14. Reset password, ended sessions, removed rule, told security.", "User got sign-in prompts all night. Reset the password and explained that unknown prompts must be denied.", "The Authenticator app sent prompts by mistake. Reset the password, and no new prompts have come since then."]},
  {"title": "Laptop left on the train", "who": "Willem, Sales", "p": "P2", "report": "My laptop is still on the train to Utrecht. There are quotes for clients on it!", "checks": [{"t": "Look up the device in Intune", "cost": 2, "r": "LT-218, encrypted with BitLocker, online 40 minutes ago."}, {"t": "Ask when and where he last had it", "cost": 1, "r": "Train of 08:12, second carriage. He already called the railway."}], "fixes": [{"t": "Wipe his laptop, revoke his sessions and report the loss to security", "cost": 4, "ok": true, "needs": [0], "needMsg": "You wiped without looking up which device it was.", "r": "The wipe starts as soon as the laptop is online. Security decides about a data breach report."}, {"t": "Give the railway a day to find it, because the disk is encrypted", "cost": 1, "r": "Every hour counts, and a report may be required by law within days. Encryption helps, but it's no reason to wait."}, {"t": "Reset his password, hand him a loan laptop and close the ticket", "cost": 3, "r": "He can work again, but the lost laptop isn't wiped and security doesn't know about it."}], "notes": ["LT-218 left on the train, BitLocker on. Wipe sent, sessions ended, loss reported to security.", "Willem left his laptop on the train. The railway has been called, and he gets a message when it's found.", "LT-218 was stolen from the train. The wipe has finished, so no client data can have leaked."]},
  {"title": "This device doesn't meet requirements", "who": "Karin, Finance", "p": "P3", "report": "After six weeks of leave I can't open my mail. It says my device doesn't meet the requirements.", "checks": [{"t": "Look at the compliance status in Intune", "cost": 2, "r": "Not compliant: no check-in for 44 days."}, {"t": "Check whether BitLocker is on", "cost": 1, "r": "On. Nothing wrong there."}], "fixes": [{"t": "Install the waiting updates and sync the device", "cost": 4, "ok": true, "needs": [0], "needMsg": "Right fix, but nothing you checked showed why the device fails. Look at what the management system says first next time.", "r": "Compliant after ten minutes. Mail opens."}, {"t": "Exclude Karin from the policy until the end of the week", "cost": 1, "r": "It works, and now her account is the weakest one in Finance. Security turns it back."}, {"t": "Turn BitLocker off and on again, and then restart", "cost": 6, "r": "BitLocker was already on and fine. The laptop still hasn't checked in for 44 days."}], "notes": ["No check-in for 44 days because of leave. Installed updates and synced. Compliant, and her mail opens.", "Mail was blocked by the policy. Worked on the laptop for a while, and then the user could open mail again.", "BitLocker was off after her leave. Turned it on and synced. The laptop is compliant and mail opens."]},
  {"title": "Guest can't get on the Wi-Fi", "who": "Reception", "p": "P4", "report": "A visitor wants to use the Wi-Fi, but the page with the code doesn't appear.", "checks": [{"t": "Ask which network the visitor chose", "cost": 1, "r": "Contoso-Guest, connected, no internet."}, {"t": "Ask if a VPN is on", "cost": 1, "r": "Yes, a VPN from the visitor's own company starts automatically."}], "fixes": [{"t": "Pause the VPN, so that the sign-in page can open", "cost": 2, "ok": true, "needs": [1], "needMsg": "Right fix, but nothing you checked showed what blocks the page. Ask what else runs on the laptop first next time.", "r": "The page appears and the visitor is online. After that the VPN goes on again."}, {"t": "Give the visitor the password of the office network", "cost": 1, "r": "An unknown laptop on the internal network. Never do that."}, {"t": "Restart the access point at reception and try again", "cost": 4, "r": "Other guests lose their connection for a minute. The visitor's VPN still blocks the page."}], "notes": ["The visitor's own VPN blocked the guest sign-in page. Paused it, signed in, turned it on again. Online now.", "Visitor couldn't get on the guest Wi-Fi. Helped at the desk of reception, and the connection works now.", "The guest Wi-Fi had a fault this morning. The sign-in page came back by itself. The visitor is online."]},
  {"title": "Files gone from SharePoint", "who": "Marketing", "p": "P2", "report": "The whole folder Spring Campaign is gone. We present it this afternoon!", "checks": [{"t": "Open the recycle bin of the site", "cost": 2, "r": "Spring Campaign, deleted at 09:31 by a colleague who was tidying up."}, {"t": "Ask if anyone has a local copy", "cost": 2, "r": "Only an old version of two slides."}], "fixes": [{"t": "Restore the folder from the recycle bin", "cost": 2, "ok": true, "needs": [0], "needMsg": "Right fix, but nothing you checked showed where the folder went. Look on the site itself first next time.", "r": "Everything is back in its place, with all versions."}, {"t": "Ask the backup team for a full restore", "cost": 10, "r": "That takes until tomorrow. The recycle bin is quicker."}, {"t": "Rebuild it from the old slides of a colleague", "cost": 8, "r": "You have two old slides. The whole folder was waiting in the recycle bin."}], "notes": ["A colleague deleted the folder at 09:31. Restored it from the site's recycle bin. The team opened the slides.", "The folder Spring Campaign was gone from the site. It's back in its place, and Marketing can present today.", "SharePoint lost the folder at 09:31. The backup team put it back, and the team has opened the slides."]},
  { title: "Outlook keeps asking for my password", who: "Maria, Finance", p: "P3", report: "Since this morning Outlook pops up a password box every few minutes.",
    checks: [
      { t: "Ask if the password changed recently", cost: 1, r: "Yes, she changed it yesterday on the web portal." },
      { t: "Open Credential Manager", cost: 2, r: "There is an old saved Office credential from last month." }
    ],
    fixes: [
      { t: "Remove the stale credential and sign in again", cost: 3, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed what Outlook still uses. Look at what Windows has saved first next time.", r: "No more prompts." },
      { t: "Rebuild her mail profile and add the account", cost: 10, r: "It rebuilds and still prompts. The stale credential is still there." },
      { t: "Reset her password once more and try again", cost: 2, r: "Now there's a third password, and Outlook still tries the old one it saved." }
    ],
    notes: ["Old password was still saved after yesterday's change. Removed it in Credential Manager. No more prompts.", "Outlook asked for a password every few minutes. Worked on her settings, and the prompts have stopped.", "The mail profile was damaged. Rebuilt it and added the account again. The user gets no more prompts."] },
  { title: "Printer says offline", who: "Reception", p: "P4", report: "The front desk printer shows offline. We use the one in the hall for now.",
    checks: [
      { t: "Look at the printer's display", cost: 1, r: "It says Ready, IP 192.168.1.50." },
      { t: "Ping the printer", cost: 1, r: "Replies in 2 ms." },
      { t: "Open the print queue", cost: 1, r: "A job from 09:02 is stuck in Error and blocks everything behind it." }
    ],
    fixes: [
      { t: "Cancel the stuck job and restart the print spooler", cost: 4, ok: true, needs: [2], needMsg: "Right fix, but nothing you checked showed the cause. Look at the PC's side of the printing first next time.", r: "The queue clears and test page prints." },
      { t: "Reinstall the printer driver on the front desk PC", cost: 8, r: "The stuck job is still blocking the queue." },
      { t: "Turn the printer off and on, and wait until it's ready", cost: 3, r: "It says Ready, as it did before. The stuck job is in the queue on the PC." }
    ],
    notes: ["Job of 09:02 was stuck and blocked the queue. Cancelled it, restarted the spooler. Test page is good.", "Printer at the front desk was offline. Looked at the queue and the network, and it's printing again now.", "The printer had lost its network address. Set it again and restarted it. Test page is good."] },
  { title: "No internet on my laptop", who: "Joris, Sales", p: "P3", report: "Nothing loads. Teams, browser, nothing.",
    checks: [
      { t: "Ask if colleagues have the same problem", cost: 1, r: "No, only him." },
      { t: "Look at the network icon", cost: 1, r: "An airplane symbol. Airplane mode is on." }
    ],
    fixes: [
      { t: "Turn airplane mode off", cost: 1, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at the network settings of the laptop first next time.", r: "Wi-Fi reconnects and everything loads." },
      { t: "Reset the office router", cost: 5, r: "You just disconnected 40 people. His laptop is still offline." },
      { t: "Reinstall the Wi-Fi driver", cost: 6, r: "The driver was fine. Airplane mode is still on, so the Wi-Fi stays off." }
    ],
    notes: ["Airplane mode was on. Turned it off, the Wi-Fi connected, and the user can load pages again.", "User had no internet in Teams and the browser. Checked the laptop, and now everything loads again.", "The office router had a fault. Reset it, the Wi-Fi connected, and the user can load pages again."] },
  { title: "Account locked", who: "Caller says: Pieter, Logistics", p: "P3", report: "I'm locked out, can you just reset my password quickly? I'm in a hurry.",
    checks: [
      { t: "Verify identity: call back on the number in the directory", cost: 2, r: "Pieter answers on his registered number and confirms the request." },
      { t: "Check the lockout source", cost: 2, r: "Old password still saved on his phone's mail app." }
    ],
    fixes: [
      { t: "Unlock, set a temporary password, force change at next logon, and update the password in the mail app on his phone", cost: 4, ok: true, needs: [0, 1], needMsg: "This fix needs two checks first: who is calling (hurry and pressure are the classic social engineering combo), and what keeps locking the account.", r: "He's back in, changes the password, and his phone no longer locks him out." },
      { t: "Unlock, and set a password that you both know so he can go on", cost: 2, r: "Now you know his password, and it stays in use. A temporary one has to be changed at the next sign-in." },
      { t: "Raise the number of wrong tries before an account gets locked", cost: 3, r: "That makes it easier to guess passwords for every account. Pieter is still locked out." }
    ],
    notes: ["Identity checked by callback. His phone's mail app still used the old password: updated. Unlocked, temporary password, he's back in.", "User was locked out and in a hurry. Unlocked the account and set a temporary password. He can sign in again.", "Recognised the user by his voice. He typed his password wrong too often. Unlocked, temporary password set."] },
  { title: "Email down?", who: "Multiple callers", p: "P1", report: "Five calls in two minutes: nobody can send or receive mail.",
    checks: [
      { t: "Check the monitoring dashboard", cost: 1, r: "Mail server MX01 has been unreachable for 6 minutes. Alarm is red." },
      { t: "Test your own mailbox", cost: 1, r: "Your Outlook is disconnected too." }
    ],
    fixes: [
      { t: "Escalate to the Server team, as this is a major incident", cost: 1, ok: true, needs: [[0, 1]], needMsg: "Right fix, but nothing you checked showed how big this is. Test it yourself or look at the monitoring first next time.", r: "The Server team picks it up and you post a status message for callers." },
      { t: "Help the callers restart Outlook, one by one", cost: 10, r: "Doesn't help. The server is down." },
      { t: "Log into MX01 yourself and restart the mail service", cost: 4, r: "MX01 can't be reached, so you can't sign in either. And the Server team still knows nothing." }
    ],
    notes: ["MX01 not reachable, nobody has mail. Escalated to the Server team as major incident. Status message posted.", "Many calls about mail that doesn't arrive. Passed it on to the Server team, and told the callers to wait.", "MX01 is down because of last night's update. Escalated to the Server team. Mail will be back within the hour."] },
  { title: "Monitor says No signal", who: "Ahmed, HR", p: "P4", report: "After the cleaners came in, my second screen says no signal. I can go on with the first one.",
    checks: [
      { t: "Check the cable at the PC end", cost: 1, r: "The DisplayPort cable hangs half out." },
      { t: "Check the monitor's input source", cost: 1, r: "Set to DisplayPort, which is correct." }
    ],
    fixes: [
      { t: "Reseat the DisplayPort cable", cost: 1, ok: true, needs: [0], needMsg: "Right fix, but nothing you checked showed the cause. Look at the connections first next time.", r: "Picture is back." },
      { t: "Swap the monitor for a spare one", cost: 10, r: "The new one also says no signal. The cable is still loose." },
      { t: "Reinstall the video driver", cost: 5, r: "The first screen works, so the driver was fine. The cable still hangs half out." }
    ],
    notes: ["DisplayPort cable hung half out of the PC after cleaning. Pushed it back in. Both screens work.", "Second screen gave no signal after the cleaners came. Went to the desk, and both screens work again.", "The input of the monitor was set wrong after cleaning. Set it to DisplayPort. Both screens work now."] },
  { title: "Teams mic not working", who: "Lotte, Marketing", p: "P3", report: "People can't hear me in Teams calls.",
    checks: [
      { t: "Open Teams device settings", cost: 1, r: "Microphone is set to the webcam mic, which is muted on the camera." },
      { t: "Check Windows microphone privacy", cost: 1, r: "Apps are allowed to use the microphone." }
    ],
    fixes: [
      { t: "Select the headset mic in Teams and make a test call", cost: 2, ok: true, needs: [0], needMsg: "Right fix, but nothing you checked showed the cause. Look at the settings inside Teams first next time.", r: "The test call plays her voice back clearly." },
      { t: "Remove Teams, install it again and sign in", cost: 10, r: "After reinstall it picks the webcam mic again." },
      { t: "Allow the microphone in the Windows settings", cost: 1, r: "Apps were already allowed to use it. Teams still listens to the muted webcam." }
    ],
    notes: ["Teams used the webcam mic, which was muted. Chose the headset mic. Her voice is clear in a test call.", "Nobody could hear the user in Teams calls. Went through the settings with her, and now it works again.", "Windows blocked the microphone for apps. Allowed it in the settings. Her voice is clear in a test call."] },
  { title: "Pop-up: your PC is infected", who: "Wim, Warehouse", p: "P2", report: "A loud page says my computer has a virus and to call a support number.",
    checks: [
      { t: "Ask if he called the number or installed anything", cost: 1, r: "No, he called you straight away." },
      { t: "Look at the page", cost: 1, r: "A full-screen browser page with a fake Windows logo and a phone number. A tech support scam." }
    ],
    fixes: [
      { t: "Close the browser in Task Manager, run a full scan and tell Security", cost: 3, ok: true, needs: [1], needMsg: "Right fix, but you didn't look at what is on the screen. See it for yourself first next time.", r: "Scan is clean. Security blocks the domain for everyone." },
      { t: "Call the number from your own phone, to find out who is behind it", cost: 5, r: "That's what they want. Now they know that the trick works here, and the page is still open." },
      { t: "Restart the PC so that the page goes away, and close the ticket", cost: 1, r: "The page is gone, but nobody scanned the PC, and Security doesn't know about the scam." }
    ],
    notes: ["Fake support page. User didn't call or install anything. Browser closed, scan clean, page sent to Security.", "User had a loud page with a phone number. Closed the browser, and the PC works normally for him again.", "PC had a virus that showed a phone number. The scan removed it, and the address was sent to Security."] },
  { title: "OneDrive not syncing", who: "Priya, Legal", p: "P3", report: "My OneDrive files haven't synced since Friday. A colleague can't see my changes.", checks: [
      { t: "Click the OneDrive cloud icon in the taskbar", cost: 1, r: "It says Syncing paused. She paused it on Friday on the train hotspot and forgot." },
      { t: "Check her OneDrive storage use", cost: 2, r: "12 GB of 1 TB used. Plenty of space." }
    ], fixes: [
      { t: "Resume syncing and watch the files upload", cost: 1, ok: true, needs: [0], needMsg: "Right fix, but nothing you checked showed the cause. Look at what OneDrive itself says first next time.", r: "34 waiting files upload and her colleague sees the changes." },
      { t: "Clear the browser cache and sign in on the web", cost: 5, r: "The web still shows the old versions. The changes are sitting on her laptop, waiting for sync." },
      { t: "Ask for more storage, so all files fit", cost: 5, r: "She uses 12 GB of 1 TB, so there was room enough. The sync is still paused." }
    ], notes: ["Sync was paused since Friday. Resumed it, 34 files uploaded, and a colleague sees the new versions.", "OneDrive didn't sync since Friday. Worked on it with the user, and her colleague sees the files again.", "OneDrive was full, so nothing synced. Made room, 34 files uploaded, and a colleague sees the changes."] },
  { title: "Shared mailbox gone", who: "Daan, Customer Service", p: "P3", report: "The Support shared mailbox disappeared from my Outlook. My colleagues still have it.", checks: [
      { t: "Ask if anything changed on his PC", cost: 1, r: "He got a replacement laptop yesterday with a fresh Outlook profile." },
      { t: "Check his rights on the mailbox in the admin center", cost: 2, r: "He has Full Access through the CS-Support group. Access via a group doesn't add the mailbox to Outlook by itself." }
    ], fixes: [
      { t: "Add the mailbox in Account Settings > More Settings > Advanced", cost: 2, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed why the mailbox is missing. Look at how he gets his access first next time.", r: "The Support mailbox shows up in his folder list and he can open new mail." },
      { t: "Rebuild his Outlook profile and wait until all mail is back", cost: 8, r: "New profile, same result. Group access never adds the mailbox on its own." },
      { t: "Put him in the CS-Support group again and restart Outlook", cost: 3, r: "He was already in the group. Access through a group doesn't add the mailbox to Outlook." }
    ], notes: ["New laptop, and access by group doesn't add a mailbox. Added it by hand in Outlook. User can open it.", "Support mailbox was missing in Outlook. Looked at his rights and his profile, and he can open it again.", "User had lost his rights on the mailbox. Put him in the group CS-Support, and he can open it again."] },
  { title: "BitLocker key screen", who: "Sven, Engineering", p: "P2", report: "I'm at the IT desk with my laptop. It wants a BitLocker recovery key since last night, and I present to a client at 11:00.", checks: [
      { t: "Ask what happened last night", cost: 1, r: "The vendor tool installed a BIOS update overnight." },
      { t: "Look up the Key ID from the screen in Entra ID", cost: 2, r: "The Key ID matches a recovery key stored for his device." }
    ], fixes: [
      { t: "Enter the matching recovery key and let Windows start", cost: 2, ok: true, needs: [1], needMsg: "Right fix, but you never looked up which key belongs to this laptop. Find it first next time.", r: "Windows starts. A second restart goes straight to the logon screen." },
      { t: "Reinstall Windows from a USB stick and set the laptop up again", cost: 12, r: "Two hours gone and his unsynced files with them. The key was in Entra ID all along." },
      { t: "Turn off Secure Boot in the BIOS", cost: 4, r: "BitLocker sees one more change and still asks for the key. And the laptop is less safe now." }
    ], notes: ["BIOS update at night set off BitLocker. Key ID matched in Entra ID, key entered. Second restart was fine.", "Laptop asked for a BitLocker key this morning. Gave the user the key, and he is in time for his client.", "BitLocker asked for a key after too many wrong passwords. Looked it up, entered it, and Windows starts again."] },
  { title: "New phone, no MFA", who: "Caller says: Fatima, Sales", p: "P3", report: "I got a new phone and the Authenticator app is empty. I can't sign in. Can you reset my MFA?", checks: [
      { t: "Verify identity: call back on her desk number in the directory", cost: 2, r: "Fatima answers at her desk and confirms the request." },
      { t: "Check her sign-in log in Entra ID", cost: 2, r: "Only failed MFA prompts from the office this morning. Nothing odd." }
    ], fixes: [
      { t: "Require MFA re-registration and talk her through adding the new phone", cost: 3, ok: true, needs: [0], needMsg: "You reset MFA for a caller you didn't verify. Fake MFA reset calls are a common way to take over accounts.", r: "She adds the new phone in My Security Info and approves a test sign-in." },
      { t: "Have her remove the Authenticator app and install it again on the new phone", cost: 5, r: "The app installs fine but stays empty. The new phone isn't registered to her account." },
      { t: "Turn off MFA for her account until she has set up the new phone in the app", cost: 1, r: "Now her password alone is enough to get in. An exception like that is easily forgotten." }
    ], notes: ["New phone without MFA. Called back to check who it was. Reset MFA, new phone added, test sign-in approved.", "User has a new phone and couldn't sign in. Reset MFA for her, and she can approve sign-ins again now.", "Authenticator app was damaged on the new phone. She installed it again, and a test sign-in was approved."] },
  { title: "VPN won't connect", who: "Bram, Field Service", p: "P3", report: "Working from home today. The VPN says authentication failed. It worked on Friday.", checks: [
      { t: "Ask if his home internet works", cost: 1, r: "Yes, websites and streaming work fine." },
      { t: "Look at his account in Active Directory", cost: 2, r: "His password expired yesterday. The VPN signs in with that password." }
    ], fixes: [
      { t: "Have him change his password in the self-service portal, then reconnect", cost: 3, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at his account first next time.", r: "New password set and the VPN connects." },
      { t: "Talk him through reinstalling the VPN client and setting it up again", cost: 8, r: "Fresh client, same error. The expired password is still the problem." },
      { t: "Let him restart his router at home and try the connection again", cost: 2, r: "His internet was fine all along. The expired password is still the problem." }
    ], notes: ["AD password expired yesterday. User changed it in the self-service portal, and the VPN connects again.", "VPN gave an error at home. Went through a few steps with the user by phone, and now the VPN connects.", "The VPN client was damaged after the weekend. Installed it again with the user, and the VPN connects again."] },
  { title: "Laptop crawling", who: "Joost, Purchasing", p: "P3", report: "My laptop is so slow I can hardly work. It also says I'm low on disk space.", checks: [
      { t: "Open Task Manager", cost: 1, r: "CPU 12%, memory 48%. The disk is busy, nothing else stands out." },
      { t: "Check free space on C:", cost: 1, r: "600 MB free of 256 GB." },
      { t: "Open Settings > System > Storage", cost: 2, r: "The Downloads folder holds 140 GB: years of installers, videos and zip files." }
    ], fixes: [
      { t: "Clear old downloads with him", cost: 3, ok: true, needs: [2], needMsg: "Right fix, but nothing you checked showed what takes the space. Look at what fills the disk first next time.", r: "C: now has 150 GB free and the laptop is quick again." },
      { t: "Run a full antivirus scan and wait for the result", cost: 6, r: "The scan is clean and takes an hour on the full disk. Still slow." },
      { t: "Restart the laptop", cost: 1, r: "Half of the memory was free already. It crawls again: 600 MB free is still too little." }
    ], notes: ["C: had 600 MB free, 140 GB in Downloads. Cleaned up with the user, 150 GB free now. It's fast again.", "Laptop was slow and low on space. Removed a number of files and ran a scan. User says that it's better.", "A virus had filled the disk with files. The scan removed it, 150 GB free now. User says that it's fast again."] },
  { title: "Searches go to odd site", who: "Femke, Marketing", p: "P2", report: "My searches open some weird site full of ads, not Google. It started after I added a PDF converter to Chrome.", checks: [
      { t: "Open the browser's extensions page", cost: 1, r: "An extension called Easy PDF Convert can read and change data on all websites." },
      { t: "Check the default search engine", cost: 1, r: "Set to an unknown search site and locked by that extension." }
    ], fixes: [
      { t: "Remove the extension, reset the search engine and tell Security", cost: 3, ok: true, needs: [[0, 1]], needMsg: "Right fix, but nothing you checked showed what changes the searches. Look at the settings of the browser first next time.", r: "Searches go to Google again. Security blocks the extension for all staff." },
      { t: "Set Google as the search engine again in the Chrome settings", cost: 1, r: "Within a minute the extension switches it back to the odd site." },
      { t: "Clear the history and cookies, and run a full virus scan", cost: 6, r: "The sign-in also brings the extension back. The searches still go to the odd site." }
    ], notes: ["Extension Easy PDF Convert changed her searches. Removed it, search reset, Security told. Google is back.", "Searches went to a strange site. Worked on the settings of the browser. The user sees Google again now.", "A virus on the laptop changed her searches. The scan removed it, Security was told, and Google is back."] },
  { title: "First day, can't log in", who: "Hanna, HR (new starter)", p: "P3", report: "It's my first day. My username and password don't work on the laptop.", checks: [
      { t: "Ask her to check Caps Lock and the username", cost: 1, r: "She types hanna.devries correctly, Caps Lock is off." },
      { t: "Look up her account in Active Directory", cost: 2, r: "The account exists but is disabled. HR entered her start date as next Monday." }
    ], fixes: [
      { t: "Confirm the start date with her manager, then enable the account", cost: 3, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at her account first next time.", r: "Her manager confirms today is right. She signs in and sets her own password." },
      { t: "Reset her password and read the new one out to her slowly", cost: 6, r: "The reset works, but a disabled account still can't sign in." },
      { t: "Make a second account for her", cost: 6, r: "Now she has two accounts, and her mail and rights are on the first one. The wrong date is still there." }
    ], notes: ["Account was off: HR had the wrong start date. Manager confirmed today. Enabled it, and she signed in.", "New colleague couldn't sign in on her first day. Worked on the account, and she has set her own password.", "New colleague typed her username wrong. Helped her with it, and she signed in and set her own password."] },
  { title: "Access to a colleague's mailbox", who: "Erik, Sales manager", p: "P3", report: "Jeroen is off sick for two weeks and customers keep mailing him. Give me access to his mailbox, please.", checks: [
      { t: "Get written approval as the mailbox access policy requires", cost: 2, r: "HR approves two weeks of access by email. You attach it to the ticket." },
      { t: "Check if Jeroen has an out of office set", cost: 1, r: "No. Customers get no reply at all." }
    ], fixes: [
      { t: "Grant Erik Full Access, set an out of office and plan the removal date", cost: 3, ok: true, needs: [0], needMsg: "You opened a colleague's mailbox without approval. Mail can hold private and HR matters, so access needs sign-off first.", r: "Erik sees the mailbox in Outlook. Customers get an auto-reply that points to him." },
      { t: "Reset Jeroen's password and give the new one to Erik for these two weeks", cost: 5, r: "Sharing a password breaks policy, and the MFA prompt goes to Jeroen's phone anyway." },
      { t: "Forward all of Jeroen's mail to Erik", cost: 2, r: "HR approved two weeks of access. This has no end date, and customers still get no reply that Jeroen is away." }
    ], notes: ["HR approval attached. Erik has Full Access for two weeks and can open it. Auto-reply on, removal planned.", "Erik takes over the mail of Jeroen. Gave him Full Access to the mailbox, and he sees it in his Outlook.", "Jeroen agreed that Erik reads his mail. Access given, auto-reply on, and Erik sees the mailbox in Outlook."] },
  { title: "Can't book in the director's calendar", who: "Mila, Office manager", p: "P4", report: "I'm supposed to plan meetings for the director, but I can only see when she is busy. The first one is next month.", checks: [
      { t: "Check the director's calendar permissions", cost: 2, r: "Mila has the right Can view when I'm busy. Nothing more." },
      { t: "Ask the director what Mila may do", cost: 1, r: "She replies in Teams: Mila may create and change her meetings." }
    ], fixes: [
      { t: "Give Mila edit rights on the director's calendar", cost: 2, ok: true, needs: [1], needMsg: "Right fix, but nobody asked the director. Rights on her calendar need her OK first.", r: "Mila creates a test meeting in the director's calendar and it shows up for both." },
      { t: "Publish the calendar as a web link for Mila", cost: 5, r: "A published calendar is read-only. She still can't book anything." },
      { t: "Give Mila full access to the whole mailbox of the director", cost: 3, r: "Now she can read all of the director's mail, private mail too. Nobody asked for that much." }
    ], notes: ["Mila could only see when the director is busy. Director agreed, edit rights given, test meeting worked.", "Mila has to plan meetings for the director. Changed her rights on the calendar, and she can go on now.", "Calendar rights were lost after an update. Gave Mila edit rights again, and a test meeting worked."] }
];
// Why a ticket has this priority: you read it right after choosing.
const prioWhy = {
  "Word is read-only": "One person, who can still read files. No deadline.",
  "14 sign-in prompts last night": "One person, but somebody else may be in the account right now. A security risk goes up.",
  "Laptop left on the train": "One laptop, but with customer data on it. That's a security risk.",
  "This device doesn't meet requirements": "One person without mail, no deadline.",
  "Guest can't get on the Wi-Fi": "A visitor, not somebody's work. A small thing.",
  "Files gone from SharePoint": "A team needs the files this afternoon: a hard deadline, so it can't wait its turn. They can still do other work, so not P1.",
  "Outlook keeps asking for my password": "One person is held up, but mail still works in between.",
  "Printer says offline": "Printing works on the other printer, so nobody is stuck.",
  "No internet on my laptop": "One person can't work. Annoying, but there is no deadline and no risk for others, so it waits its turn.",
  "Account locked": "One person. Being in a hurry isn't the same as a deadline.",
  "Email down?": "Nobody in the company can mail. This goes before everything else.",
  "Monitor says No signal": "The first screen still works, so the work goes on.",
  "Teams mic not working": "One person is held up in calls, the rest works.",
  "Pop-up: your PC is infected": "One person, but a possible break-in. A security risk goes up.",
  "OneDrive not syncing": "One person and a colleague are held up. The files are still there.",
  "Shared mailbox gone": "One person. The colleagues still answer the mail.",
  "BitLocker key screen": "One person, but with a client at 11:00. A hard deadline goes up.",
  "New phone, no MFA": "One person can't sign in, no deadline.",
  "VPN won't connect": "One person can't get to the office from home, no deadline.",
  "Laptop crawling": "One person works slowly.",
  "Searches go to odd site": "One person, but the add-on may be reading along. A security risk goes up.",
  "First day, can't log in": "One person can't work yet. A first day feels urgent, but there is no deadline and no risk for others, so it waits its turn.",
  "Access to a colleague's mailbox": "Customers wait a little, but it can take its turn. It also needs approval first.",
  "Can't book in the director's calendar": "A wish for next month. Nothing is broken."
};
shiftTickets.forEach(k => { k.pw = prioWhy[k.title]; });

const exam1 = [
  {"q": "An app on a Windows PC crashes every time. Where do you find the faulting module?", "a": ["Event Viewer, Application log", "Event Viewer, Security log", "Task Manager, Details tab", "Device Manager, hidden devices"], "why": "The Application log names the program and the module that failed."},
  {"q": "A user on the phone says the callback number in the directory is wrong. You…", "a": ["Verify another way, such as through the manager", "Call the new number and see whether they pick up", "Correct the number in the directory, then call it", "Ask for their old password as proof"], "why": "A number the caller gives proves nothing. Use a source the caller doesn't control."},
  {"q": "Which message to a user is best during an outage?", "a": ["Email is down for everyone. Teams works. Next update at 11:00.", "Email may be slow or down for some of you. We're looking into it.", "The Exchange cluster lost quorum after a failed node.", "Email should be back soon. Please try again now and then."], "why": "What is broken, what still works, and when you'll say more."},
  { q: "Priority is usually worked out from…", a: ["Impact and urgency", "Urgency and waiting time", "Impact and cost of the fix", "The job title of the user"], why: "Impact (how many, how badly) times urgency (how soon it hurts)." },
  { q: "An SLA is…", a: ["An agreed target for response and resolution times", "An agreement between two teams inside IT", "A list of everything that people can order from IT", "A contract with the supplier of hardware and software"], why: "A Service Level Agreement sets what users can expect and when." },
  { q: "First contact resolution means…", a: ["Solved during the first interaction, without escalation", "Answered by a person within the agreed response time", "Solved by the first line within one working day", "Sent to the right team at the first attempt"], why: "A key helpdesk measure. Higher is better for users and cost." },
  { q: "Which is the strongest sign of phishing?", a: ["Urgent pressure plus a link to a look-alike domain", "A spelling mistake in an email from a colleague", "An email with a large attachment from a customer", "A newsletter that the user never signed up for"], why: "Urgency and a look-alike sender or link are the classic combination." },
  { q: "Windows command to check and repair system files?", a: ["sfc /scannow", "ipconfig /flushdns", "chkdsk /f", "gpupdate /force"], why: "System File Checker replaces corrupted Windows files." },
  { q: "Least privilege means…", a: ["People get only the access their job needs", "People get the same access as their manager", "Only IT staff get access to the shared folders", "New people get no access in their first month"], why: "It limits the damage from mistakes and compromised accounts." },
  { q: "Why keep a knowledge base?", a: ["So known fixes are reused and tickets get solved faster and the same way", "So users can see the status of their tickets without calling the helpdesk", "So every device, its owner and its warranty date are listed in one place", "So the passwords of shared accounts are in one place for the whole team"], why: "Write it once, solve it a hundred times." },
  { q: "Where do you turn off apps that start with Windows?", a: ["Task Manager > Startup apps", "Device Manager > Drivers", "Services > Startup type", "BIOS > Boot order"], why: "Fewer startup apps means a faster logon." },
  { q: "A service failed at startup and you want to know why. Where do you look?", a: ["Event Viewer", "Task Manager", "Device Manager", "Disk Management"], why: "Event Viewer > Windows Logs > System records service and driver errors with a time stamp." },
  { q: "Which tool can set Windows to start in Safe Mode at the next restart?", a: ["msconfig", "taskmgr", "gpresult", "diskmgmt"], why: "msconfig > Boot > Safe boot. Untick it afterwards or the PC keeps starting in Safe Mode." },
  { q: "A new Group Policy should reach a PC now instead of at the next refresh. Which command?", a: ["gpupdate /force", "gpresult /r", "ipconfig /renew", "ipconfig /registerdns"], why: "gpupdate /force reapplies all policies now. gpresult /r only shows which ones applied." },
  { q: "Since yesterday's install Windows is unstable. What rolls back system files and settings but keeps documents?", a: ["System Restore", "Reset this PC", "Disk Cleanup", "File History"], why: "System Restore returns drivers, system files and the registry to a restore point. Personal files stay as they are." },
  { q: "A laptop shows the BitLocker recovery screen. What do you need from it to find the right key?", a: ["The Key ID on the screen", "The user's network password", "The laptop's IP address", "The Windows product key"], why: "The Key ID tells you which recovery key to look up in Entra ID or AD. Verify the user before you read the key out." },
  { q: "Which MFA method is hardest to phish?", a: ["A FIDO2 security key or passkey", "A one-time code sent by SMS or email", "A code read out by voice call", "A push message with an Approve button"], why: "A passkey only answers the real website's domain, so a fake login page gets nothing." },
  { q: "Current NIST password guidance favours…", a: ["Long passphrases checked against breach lists", "Forced password changes every 90 days", "Short passwords with symbols and digits", "Security questions next to the password"], why: "Length beats complexity rules. Change a password when there's a sign of compromise, not on a timer." },
  { q: "CompTIA malware removal: what comes right after you quarantine the infected PC?", a: ["Disable System Restore", "Educate the end user", "Update the anti-malware software", "Schedule regular scans"], why: "Restore points can hold the malware. Turn System Restore off before cleaning, then back on with a fresh point afterwards." },
  { q: "An OLA is…", a: ["An agreement between internal IT teams", "An agreement between IT and its users", "A contract with an outside supplier", "The SLA that applies to VIP users only"], why: "Operational Level Agreement. If L2 promises L1 a 2-hour pickup, the user's SLA can actually be met." },
  { q: "A user deleted a file from OneDrive for work two weeks ago. Where do you look first?", a: ["The OneDrive recycle bin", "The backup of the file server", "The Windows.old folder", "The File History of her PC"], why: "Deleted OneDrive files stay in its recycle bin for 93 days by default." },
  { q: "A useful knowledge base article for L1 contains…", a: ["Symptoms, cause, fix steps and when to escalate", "The error code, the user's name and the ticket number", "The author, the team and the date of the last change", "The full log file, with the lines that show the error"], why: "L1 must be able to recognise the issue, fix it the same way every time, and know when to stop." },
  { q: "You want to change a setting on all Sales laptops. What do you need first?", a: ["An approved change with a test and rollback plan", "A message to all of Sales with the date and time", "The approval of the manager of Sales", "A restore point on each of the laptops"], why: "Changes that touch many users need review, testing and a way back. Most outages start with a change." }
];

/* ---------- Stage 2: Desktop support ---------- */
// Five tiers of levels. Each run picks one level per tier and makes up a fresh password,
// so the answers can't be remembered from last time: files(pw) and hints(pw) build the level.
const noiseLines = (n, mark) => { const w = ["alpha", "bravo", "cedar", "delta", "ember", "fjord", "garnet", "hazel", "indigo", "juniper"]; let s = ""; for (let i = 0; i < n; i++) s += w[i % 10] + (i % 37) + "\t" + Math.abs(Math.sin(i + 1) * 1e9 | 0).toString(36) + "\n" + (mark && i === mark[0] ? mark[1] + "\n" : ""); return s; };
const wargame = [
  [{ title: "Level 1: read the note", brief: "The password for the next level is in this folder. Find it, then type submit followed by the password.", home: "/home/lvl1", user: "lvl1",
     files: pw => ({ "/home/lvl1/readme": "Welcome to the wargame.\nPassword: " + pw + "\n" }),
     hints: pw => ["List files with ls, read them with cat.", "cat readme, then submit " + pw] },
   { title: "Level 1: the docs folder", brief: "The password is in a text file inside a folder in your home directory. Type submit followed by the password.", home: "/home/lvl1", user: "lvl1",
     files: pw => ({ "/home/lvl1/docs/welcome.txt": "Welcome aboard.\nYour password: " + pw + "\n" }),
     hints: pw => ["ls shows a folder. cd into it, then ls again.", "cd docs, cat welcome.txt, then submit " + pw] }],
  [{ title: "Level 2: hidden file", brief: "ls shows nothing useful. Files whose names start with a dot are hidden.", home: "/home/lvl2", user: "lvl2",
     files: pw => ({ "/home/lvl2/notes.txt": "Nothing here. Look harder.\n", "/home/lvl2/.hidden_pass": pw + "\n" }),
     hints: () => ["ls -a shows hidden files.", "cat .hidden_pass"] },
   { title: "Level 2: a file called -", brief: "The password is in a file named - (a single dash). cat reads a dash as an option, so plain cat - shows nothing.", home: "/home/lvl2", user: "lvl2",
     files: pw => ({ "/home/lvl2/-": pw + "\n", "/home/lvl2/todo.txt": "Ask Kim why someone named a file -\n" }),
     hints: () => ["Give the path, so it doesn't look like an option. ./ means this folder.", "cat ./-"] }],
  [{ title: "Level 3: spaces in the name", brief: "The password is in a file with spaces in its name.", home: "/home/lvl3", user: "lvl3",
     files: pw => ({ "/home/lvl3/spaces in this filename": pw + "\n" }),
     hints: () => ["Wrap the filename in quotes.", "cat \"spaces in this filename\""] },
   { title: "Level 3: find the key", brief: "Somewhere under projects is one file ending in .key. Find it without opening every folder.", home: "/home/lvl3", user: "lvl3",
     files: pw => ({ "/home/lvl3/projects/2025/q1/notes.txt": "budget draft\n", "/home/lvl3/projects/2025/q2/plan.txt": "nothing to see\n", "/home/lvl3/projects/2026/q1/readme": "moved to archive\n", "/home/lvl3/projects/2026/q3/archive/old/server.key": pw + "\n", "/home/lvl3/projects/2026/q4/todo.txt": "renew certificates\n" }),
     hints: () => ["find can search by name: find <folder> -name \"*.key\"", "find projects -name \"*.key\", then cat the path it prints"] }],
  [{ title: "Level 4: needle in a folder", brief: "The folder inhere has twelve files. Only one contains the word password.", home: "/home/lvl4", user: "lvl4",
     files: pw => { const f = {}, hit = 3 + (pw.length % 8); for (let i = 0; i < 12; i++) f["/home/lvl4/inhere/file" + String(i).padStart(2, "0")] = i === hit ? "noise noise\npassword: " + pw + "\nnoise\n" : "noise ".repeat(6 + i) + "\n"; return f; },
     hints: () => ["grep can search every file in a folder at once: grep -r <word> <folder>", "grep -r password inhere"] },
   { title: "Level 4: the last line", brief: "server.log is long. The night shift wrote the password on its very last line.", home: "/home/lvl4", user: "lvl4",
     files: pw => { let s = ""; for (let i = 0; i < 300; i++) s += `2026-12-05 0${Math.floor(i / 60)}:${String(i % 60).padStart(2, "0")}:1${i % 10} INFO ${i % 7 ? "request served in " + (20 + i % 90) + " ms" : "password check ok for user " + ["maria", "joris", "lotte"][i % 3]}\n`; return { "/home/lvl4/server.log": s + "handover note: today's password is " + pw + "\n" }; },
     hints: pw => ["tail shows the end of a file.", "tail -n 1 server.log, then submit " + pw] }],
  [{ title: "Level 5: the one line", brief: "data.txt has hundreds of lines. The password is next to the word millionth.", home: "/home/lvl5", user: "lvl5",
     files: pw => ({ "/home/lvl5/data.txt": noiseLines(400, [233, "millionth\t" + pw]) }),
     hints: () => ["Don't read 400 lines. Search for the word.", "grep millionth data.txt"] },
   { title: "Level 5: capitals matter", brief: "One file in vault holds the password, written as PASSWORD= in capitals. The other files are full of lowercase noise.", home: "/home/lvl5", user: "lvl5",
     files: pw => { const f = {}, hit = 2 + (pw.length % 15); for (let i = 0; i < 18; i++) f["/home/lvl5/vault/box" + String(i).padStart(2, "0")] = "password reset requested\n".repeat(1 + i % 3) + (i === hit ? "PASSWORD=" + pw + "\n" : ""); return f; },
     hints: () => ["grep is case-sensitive: grep PASSWORD only matches capitals. Add -r for a whole folder.", "grep -r PASSWORD vault"] }]
];
const wargameWords = ["kettle", "violet", "harbor", "copper", "falcon", "maple", "cobalt", "ember", "juniper", "marble", "orbit", "pepper", "quartz", "raven", "saffron", "tundra", "willow", "zephyr", "lantern", "meadow"];

// Six faults; a run picks three. id selects the matching command handler in game.js (WIN).
const netLab = [
  { id: "gw", title: "Only the office works", brief: "Daan's PC reaches the printer and the file server, but nothing outside the office. Office standard: 192.168.20.0/24, gateway 192.168.20.1. Fix it, then type check.", prompt: "C:\\Users\\daan>", state: { gw: "192.168.20.254" },
    hints: ["Local works, outside doesn't. Which device sends traffic out of the subnet? Look at ipconfig.", "The default gateway is .254, but the router is .1.", "netsh interface ip set address \"Ethernet\" static 192.168.20.45 255.255.255.0 192.168.20.1, then check."] },
  { id: "proxy", title: "Proxy error", brief: "Lotte can ping everything, but Windows Update and the company apps say they can't reach the proxy. The old proxy 10.0.0.250 was switched off last week; PCs now go direct. Fix it, then type check.", prompt: "C:\\Users\\lotte>", state: { proxy: "10.0.0.250:8080" },
    hints: ["Ping works, so the network is fine. Apps and services use the WinHTTP proxy: netsh winhttp show proxy.", "It still points at the switched-off proxy.", "netsh winhttp reset proxy, then check."] },
  { id: "dup", title: "Drops every few minutes", brief: "Sven's PC has a static address someone typed in years ago. Since a new label printer arrived, his network keeps dropping. Company PCs should use DHCP. Fix it, then type check.", prompt: "C:\\Users\\sven>", state: { dhcp: false },
    hints: ["Look at ipconfig /all. Does anything look odd next to the address?", "(Duplicate): the new printer got the same address. arp -a shows another device on it. Switch the PC to DHCP.", "netsh interface ip set address \"Ethernet\" dhcp, then ipconfig /renew, then check."] },
  { id: "dhcp", title: "Nothing works", brief: "Maria's PC reaches nothing, not even the gateway. Diagnose it from the command prompt, fix it, then type check.", prompt: "C:\\Users\\maria>", state: { dhcp: false, released: false },
    hints: ["Start with ipconfig. What kind of address does the PC have?", "169.254.x.x means no DHCP lease. Try ipconfig /release then ipconfig /renew.", "Run ipconfig /renew, then check."] },
  { id: "dns", title: "Websites won't load", brief: "Pieter can ping outside IP addresses but no website or intranet name loads. Company DNS servers are 10.0.0.53 according to the IT wiki. Fix it, then type check.", prompt: "C:\\Users\\pieter>", state: { dns: "10.0.0.99", flushed: false },
    hints: ["Compare ping 8.8.8.8 with ping intranet.contoso.local.", "Names fail, IPs work: a DNS problem. ipconfig /all shows which DNS server the PC uses.", "netsh interface ip set dns \"Ethernet\" static 10.0.0.53, then check."] },
  { id: "mask", title: "New PC, can't print", brief: "A newly set up PC at 192.168.10.130 can't reach the printer at 192.168.10.20. Office standard: 192.168.10.0/24, gateway 192.168.10.1. Fix it, then type check.", prompt: "C:\\Users\\newhire>", state: { mask: "255.255.255.128" },
    hints: ["Look closely at the subnet mask in ipconfig.", "A /25 mask (255.255.255.128) puts .130 in a different subnet from .1 and .20. The standard is /24.", "netsh interface ip set address \"Ethernet\" static 192.168.10.130 255.255.255.0 192.168.10.1, then check."] }
];

// Directory admin: the requests are built in game.js (adGame) from these people, OUs and groups.
const adSetup = {
  ous: ["Finance", "HR", "IT", "Sales", "Leavers"],
  groups: ["FIN-All", "FIN-Share-RW", "HR-All", "IT-All", "SALES-All", "Domain Admins"],
  deptGroup: { Finance: "FIN-All", HR: "HR-All", IT: "IT-All", Sales: "SALES-All" },
  people: [["Maria", "Jansen"], ["Tom", "Bakker"], ["Sven", "de Wit"], ["Aisha", "Rahman"], ["Kevin", "Dekker"], ["Joyce", "Smit"], ["Lisa", "Vos"], ["Daan", "Visser"], ["Fatima", "El Amrani"], ["Ruben", "Mulder"], ["Noor", "Hendriks"], ["Bas", "Meijer"], ["Priya", "Nair"], ["Emma", "de Graaf"], ["Lucas", "Peters"], ["Sanne", "Bos"], ["Yusuf", "Demir"], ["Iris", "Koster"]]
};

const exam2 = [
  {"q": "A new employee has an Entra ID account but no mailbox. Most likely?", "a": ["No licence assigned", "Wrong password typed", "Laptop not enrolled", "No MFA set up yet"], "why": "The mailbox is created when a licence with Exchange Online is assigned."},
  {"q": "A colleague leaves. Company data is on their private phone. In Intune you choose…", "a": ["Retire", "Wipe", "Remote lock", "Sync"], "why": "Retire removes company apps and data and leaves private photos alone. Wipe resets the whole phone."},
  {"q": "A user lost their phone and can't approve sign-ins. After you checked their identity, you give them…", "a": ["A Temporary Access Pass", "A new temporary password", "A code sent to your own phone", "A week without MFA"], "why": "A short-lived code, enough to sign in and register the new phone. MFA stays on."},
  {"q": "A user approved an MFA prompt they didn't start. Beyond a new password, what do you do?", "a": ["Revoke all sessions and check methods and mail rules", "Nothing else: a new password ends all open sessions", "Delete the account and make a new one with the same name", "Run a virus scan on the PC and clean up the browser"], "why": "A session that is already open survives a password change, and attackers leave forwarding rules and extra methods behind."},
  {"q": "\"Your device does not meet the requirements.\" Which two services work together here?", "a": ["Intune compliance and Conditional Access", "Group Policy and Active Directory", "Microsoft Defender and Windows Update", "Entra ID groups and licences"], "why": "Intune reports whether the device is compliant, Conditional Access decides whether it gets in."},
  { q: "A PC shows IP 169.254.10.4. What does that tell you?", a: ["It got no DHCP lease (APIPA)", "It has a fixed address (static)", "It is on the guest VLAN", "It got this address from DNS"], why: "Windows picks a 169.254 address when no DHCP server answers." },
  { q: "How many usable hosts fit in a /26?", a: ["62", "64", "30", "126"], why: "2^6 = 64 addresses, minus network and broadcast = 62." },
  { q: "255.255.255.0 is the same as…", a: ["/24", "/16", "/25", "/23"], why: "24 bits set to 1." },
  { q: "What does DNS do?", a: ["Turns names into IP addresses", "Hands out IP addresses", "Turns IP addresses into MAC addresses", "Shares one public IP address"], why: "DHCP hands out addresses; DNS resolves names." },
  { q: "Port 3389 is used by…", a: ["Remote Desktop (RDP)", "Web pages (HTTPS)", "Secure Shell (SSH)", "Name lookups (DNS)"], why: "443 is HTTPS, 22 SSH, 53 DNS, 3389 RDP." },
  { q: "Which command shows each hop to a destination on Windows?", a: ["tracert", "ping -t", "nslookup", "arp -a"], why: "tracert lists every router along the path." },
  { q: "What separates broadcast domains?", a: ["A router (or VLANs)", "A hub (or repeater)", "An unmanaged switch", "A Wi-Fi access point"], why: "Routers don't forward broadcasts; VLANs split a switch into separate domains." },
  { q: "A leaver's mail must be kept. What do you do with the account?", a: ["Disable it and move it to the Leavers OU", "Delete it, and restore it when somebody needs the mail", "Give it a new password for the manager", "Remove its licences and leave it enabled"], why: "Disabled keeps the data and blocks logon. Delete later per policy." },
  { q: "Which subnet does the host 192.168.10.77/27 belong to?", a: ["192.168.10.64", "192.168.10.32", "192.168.10.72", "192.168.10.96"], why: "A /27 is a block of 32: .0, .32, .64, .96. The address .77 falls in the .64 to .95 range." },
  { q: "A host has 172.16.20.130/25. What is its broadcast address?", a: ["172.16.20.255", "172.16.20.127", "172.16.20.128", "172.16.255.255"], why: "A /25 splits the last octet into 0 to 127 and 128 to 255. The host is in the upper half, so broadcast is .255." },
  { q: "A new subnet needs room for 100 hosts with the least waste. Which prefix?", a: ["/25", "/26", "/24", "/27"], why: "A /25 gives 126 usable hosts. A /26 gives only 62, and a /24 wastes over half." },
  { q: "In what order does a client get a DHCP lease?", a: ["Discover, Offer, Request, Acknowledge", "Request, Offer, Discover, Acknowledge", "Discover, Request, Offer, Acknowledge", "Offer, Discover, Acknowledge, Request"], why: "DORA: the client discovers, the server offers, the client requests, the server acknowledges." },
  { q: "Clients on VLAN 30 get no address. The DHCP server is on another subnet. What is missing?", a: ["A DHCP relay on the VLAN 30 gateway", "A bigger address scope in DHCP", "A PTR record for the DHCP server", "A shorter lease time on the scope"], why: "DHCP Discover is a broadcast and routers drop broadcasts. A relay (ip helper-address) forwards it to the server." },
  { q: "Which DNS record tells other mail servers where to deliver mail for contoso.com?", a: ["MX", "PTR", "CNAME", "AAAA"], why: "MX points to the mail server. PTR is reverse lookup, CNAME is an alias, AAAA is an IPv6 address." },
  { q: "You changed the A record for web01.contoso.com, but some users reach the old IP for another hour. Why?", a: ["Resolvers cache it until the TTL expires", "The PTR record points to the old IP", "The MX record goes before the A record", "DHCP still hands out the old DNS server"], why: "Each record has a TTL. Lower it a day before a planned change so the switch goes faster." },
  { q: "nslookup 10.0.0.25 returns the name app02.contoso.com. Which record type answered?", a: ["PTR", "A", "CNAME", "SRV"], why: "Looking up a name from an IP is a reverse lookup, served by a PTR record." },
  { q: "A new firewall rule blocks TCP 445 between two sites. What stops working?", a: ["Windows file shares (SMB)", "Web browsing (HTTPS)", "Remote Desktop (RDP)", "Name lookups (DNS)"], why: "SMB uses TCP 445. HTTPS is 443, RDP is 3389 and DNS is 53." },
  { q: "A switch forwards frames based on MAC addresses. Which OSI layer is that?", a: ["Layer 2, Data Link", "Layer 3, Network", "Layer 1, Physical", "Layer 4, Transport"], why: "MAC addresses and frames live at layer 2. IP addresses and routing are layer 3." },
  { q: "One uplink must carry VLANs 10, 20 and 30 to the next switch. How do you set the port?", a: ["As an 802.1Q trunk", "As an access port in VLAN 1", "As a SPAN mirror port", "As a PoE port with LLDP"], why: "A trunk tags each frame with its VLAN ID so several VLANs share one link. An access port carries one VLAN." },
  { q: "What is the main difference between an OU and a security group in Active Directory?", a: ["OUs hold objects for GPOs; groups grant access", "OUs grant access to shares; groups are where GPOs link", "OUs hold computers only; groups hold users", "OUs are for this domain; groups are for the cloud"], why: "Link GPOs and delegate admin rights on OUs. Give permissions to groups, never to single users." }
];

/* ---------- Stage 3: Systems admin ---------- */
const exam3 = [
  {"q": "What does the pipe | do in PowerShell?", "a": ["Passes the objects to the next command", "Writes the output to a file", "Runs both commands at the same time", "Runs the next command if the first one fails"], "why": "PowerShell passes objects with properties, not just text. That's why you can sort and filter so easily."},
  {"q": "You want to see what a PowerShell command would do without doing it. Add…", "a": ["-WhatIf", "-Force", "-Verbose", "-Confirm:$false"], "why": "-WhatIf shows the effect only. Make it a habit before every bulk change."},
  {"q": "Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 lists svc-backup. You want to disable the list. What first?", "a": ["Filter out the service accounts", "Move the accounts to another OU", "Raise the time span to 365 days", "Reset the passwords on the list"], "why": "Service accounts often look unused. Disable one and a backup or an app stops at night."},
  {"q": "Which Windows event ID tells who started a restart?", "a": ["1074", "41", "7036", "4624"], "why": "1074 in the System log names the process, the user and the reason."},
  {"q": "A backup is only a backup when…", "a": ["You have tested a restore", "The report says it succeeded", "It runs every night", "It is encrypted and offsite"], "why": "Green reports have hidden empty backups for years. Test a restore on a schedule."},
  { q: "Which command shows free space per filesystem?", a: ["df -h", "du -sh", "free -m", "ls -lh"], why: "df = disk free per filesystem. du measures folders." },
  { q: "Where do you read a systemd service's logs?", a: ["journalctl -u <service>", "systemctl cat <service>", "ps aux | grep <service>", "ls /etc/systemd/system"], why: "journalctl -u nginx shows that unit's log." },
  { q: "systemctl enable nginx does what?", a: ["Starts nginx automatically at boot", "Starts nginx now, until a restart", "Restarts nginx when it crashes", "Installs nginx from the package list"], why: "enable = at boot. start = now. You often want both." },
  { q: "The 3-2-1 backup rule:", a: ["3 copies, 2 different media, 1 offsite", "3 copies a day, 2 a week, 1 a month", "3 full copies, 2 partial, 1 encrypted", "3 days, 2 weeks and 1 month of history"], why: "And test restores. An untested backup is a hope, not a backup." },
  { q: "chmod 640 on a file gives…", a: ["Owner read/write, group read, others nothing", "Owner read/write, group nothing, others read", "Owner read, group read/write, others nothing", "Owner everything, group read, others nothing"], why: "6 = rw, 4 = r, 0 = none, for owner, group, others." },
  { q: "You deleted a 30 GB log but df still shows the disk full. Why?", a: ["A process still holds the deleted file open", "df shows the old value until the next reboot", "df leaves out files that are larger than 20 GB", "The disk needs fsck before it frees space"], why: "Space is freed when the last handle closes. Truncate instead, or restart the process." },
  { q: "Safest way to roll out an OS patch to 200 servers?", a: ["Test in staging, then roll out in waves with a rollback plan", "Test in staging, then patch all 200 in one evening with a backup", "Patch the ten least important servers first, then all the rest", "Let each server update itself in its own night, over one week"], why: "Staged rollouts limit the blast radius: the number of servers one bad patch can break. Waves after a test, and a way back." },
  { q: "Why prefer SSH keys over passwords?", a: ["Keys can't be guessed or brute-forced like passwords", "Keys are shorter and quicker to check than passwords", "Keys change by themselves every day or week", "Passwords travel over SSH without encryption"], why: "And you can disable password logins altogether." },
  { q: "What is the difference between kill -15 and kill -9?", a: ["-15 asks it to stop; -9 forces it", "-15 forces it; -9 asks it to stop", "-9 stops its children too; -15 doesn't", "-15 is for users; -9 is for root"], why: "SIGTERM (15) lets the process clean up and exit. SIGKILL (9) cannot be caught, so use it only as a last resort." },
  { q: "With umask 027, what permissions does a new regular file get?", a: ["640 (rw-r-----)", "750 (rwxr-x---)", "027 (----w-rwx)", "755 (rwxr-xr-x)"], why: "Files start at 666. Each digit of the umask takes rights away: 0 takes nothing, 2 takes write, 7 takes everything. So 6, 4, 0: 640. Directories start at 777 and get 750." },
  { q: "df -h shows 40% used, yet creating files fails with \"No space left on device\". What do you check?", a: ["Inode usage with df -i", "Free RAM with free -m", "Swap usage with swapon", "File modes with ls -l"], why: "Millions of tiny files can use up all inodes while blocks are still free." },
  { q: "A new data disk must mount at /data after every reboot. Where do you add it?", a: ["/etc/fstab", "/etc/mtab", "/etc/hosts", "/etc/profile"], why: "Add it to fstab by UUID, then run mount -a to test before you reboot. mtab only shows what is mounted now." },
  { q: "/var is on LVM and nearly full. The volume group has free space. How do you grow it online?", a: ["lvextend -r on the logical volume", "fdisk on the disk partition", "mkfs.ext4 on the logical volume", "vgextend on the volume group"], why: "lvextend -r grows the logical volume and resizes the filesystem in one step, without unmounting." },
  { q: "Which crontab line runs /opt/backup.sh at 02:30 every day?", a: ["30 2 * * * /opt/backup.sh", "2 30 * * * /opt/backup.sh", "30 2 * * 0 /opt/backup.sh", "* 2 30 * * /opt/backup.sh"], why: "The fields are minute, hour, day of month, month, day of week. A 0 in the last field means Sundays only." },
  { q: "Which command shows which process is listening on TCP port 443?", a: ["ss -tlnp", "ip route", "netstat -r", "ps aux"], why: "ss -tlnp lists TCP listening sockets with numeric ports and the owning process. ip route and netstat -r show routes, ps aux shows processes without their ports." },
  { q: "Key login works for every admin on app02. How do you turn off password logins?", a: ["Set PasswordAuthentication no in sshd_config", "Set PubkeyAuthentication no in sshd_config", "Set PermitRootLogin no in sshd_config", "Move SSH from port 22 to port 2222"], why: "Then reload sshd and test from a second session before you close the one you have open." },
  { q: "logrotate rotates app.log, but the app keeps writing to the old rotated file. What fixes it?", a: ["A postrotate step that reloads the app", "Adding compress so old files are smaller", "Running logrotate hourly instead of daily", "Giving the app write access to the new file"], why: "The app holds the old file open. Reload it in postrotate so it reopens app.log, or use copytruncate." },
  { q: "The business accepts losing at most 4 hours of data in a disaster. Which target is that?", a: ["An RPO of 4 hours", "An RTO of 4 hours", "An SLA of 4 hours", "An MTTR of 4 hours"], why: "RPO is how much data you may lose. RTO is how long you may be down before service is back." },
  { q: "Browsers trust https://shop.contoso.com, but some API clients fail with \"unable to get local issuer certificate\". Likely cause?", a: ["The intermediate cert is not sent", "The certificate has expired", "The server clock is a day behind", "The site uses a wildcard certificate"], why: "Browsers often fill in a missing intermediate themselves, other clients do not. Serve the full chain." },
  { q: "Why run the two web01 VMs in different availability zones?", a: ["A datacenter outage takes down only one", "An outage of the whole region has no effect", "Backups of both VMs are no longer needed", "Visitors are shared out over the two VMs"], why: "Each zone has its own power, cooling and network. Zones protect uptime, but you still need backups." }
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
    { p: "P3", s: "acc", t: "Set up shared mailbox permissions for Legal" },
    { p: "P1", s: "lin", t: "Payroll database server ran out of disk space on payday" },
    { p: "P1", s: "net", t: "Firewall failover left the warehouse site without network" },
    { p: "P1", s: "acc", t: "All sign-ins fail MFA after a conditional access change" },
    { p: "P2", s: "hw", t: "Three warehouse label printers stopped printing shipping labels" },
    { p: "P2", s: "acc", t: "Finance director locked out an hour before the audit meeting" },
    { p: "P2", s: "net", t: "Site-to-site VPN to the Antwerp office keeps dropping" },
    { p: "P3", s: "lin", t: "TLS certificate on the intranet server expires in ten days" },
    { p: "P3", s: "hw", t: "Docking station gives no video on a new starter's laptop" },
    { p: "P3", s: "net", t: "Patch two new desks in meeting room C to the office VLAN", train: true },
    { p: "P4", s: "hw", t: "Set up a second monitor for an employee back from leave", train: true },
    { p: "P4", s: "acc", t: "Update job titles in the directory for three people after a reorg", train: true },
    { p: "P4", s: "lin", t: "Clear out old log files on the test web server" }
  ]
};

const incident = [
  { s: "09:12. Monitoring: the VPN gateway is down. 400 remote staff can't connect and the helpdesk phones are lighting up.",
    c: [{ t: "Declare a major incident, open a bridge call and lead it", p: 20, f: "Right. Someone has to coordinate: fixers fix, you run the incident." },
        { t: "Log into the gateway, read the errors and start on the repair", p: 5, f: "Hands-on feels productive, but now nobody is coordinating or talking to users." },
        { t: "Watch the monitoring for 15 minutes, as it may be a short dip", p: 0, f: "400 people idle for 15 minutes, and nobody knows anything is being done." }] },
  { s: "09:20. The bridge is open. Users keep calling to ask what's going on.",
    c: [{ t: "Post on the status page: \"We know the VPN is down. Next update at 09:45\"", p: 20, f: "Short, honest, with a time for the next update. Calls drop off." },
        { t: "Mail all staff how the VPN gateway works and which steps the teams are taking", p: 8, f: "Too much detail and no time for the next update. Calls keep coming." },
        { t: "Hold the message until you know the cause and when it will be fixed", p: 0, f: "Silence makes people think that nobody is on it. You can say that you know about it before you know the cause." }] },
  { s: "09:31. Network team: the gateway got a firmware update last night. The logs show crashes since then.",
    c: [{ t: "Roll back to the previous known-good firmware", p: 20, f: "Restore service first, investigate later." },
        { t: "Find the fault in the new firmware first", p: 8, f: "Interesting, but users stay offline while you learn. Get the service back first." },
        { t: "Restart the gateway each time it crashes", p: 2, f: "It crashes again within minutes each time." }] },
  { s: "10:05. Rollback done. Test users can connect again.",
    c: [{ t: "Let more users test, post an update and keep watching for 30 minutes", p: 20, f: "Verified before declaring victory." },
        { t: "Post that it's solved, close the bridge and send the teams back to work", p: 8, f: "It worked for the test users. You hope it works for everyone." },
        { t: "Start the report, send the teams back to work and post an update at noon", p: 5, f: "The report can wait until tomorrow. First make sure that it works for all 400, and tell them." }] },
  { s: "Next day. What happens with the incident?",
    c: [{ t: "Hold a blameless review of what happened, so that the next update goes better", p: 20, f: "Fix the process, not the person. An action could be: try new firmware on a small group first." },
        { t: "Find out who installed the update, and have their manager talk to them", p: 0, f: "Blame teaches people to hide mistakes next time." },
        { t: "Close it with a clear note about the rollback for the next time", p: 3, f: "Then nothing changes, and the same kind of update breaks it again next quarter." }] }
];

const incidentRansom = [
  { s: "07:52. Finance reports files on their share renamed to .lockd, with a ransom note in every folder. Endpoint alerts point to file server FS02.", c: [
      { t: "Declare a major incident, take FS02 off the network and call Security", p: 20, f: "Contain first. Isolating the host stops the spread and keeps it running for the forensics." },
      { t: "Power off FS02 at once, call Security and declare a major incident", p: 8, f: "It stops the encryption, but you lose the evidence in memory that Security wants. Taking it off the network was better." },
      { t: "Restore the share from last night's backup so Finance can work", p: 2, f: "The attacker may still be inside. Restore now and it gets encrypted again." }
    ] },
  { s: "08:15. Security confirms ransomware. Management wants to know what staff will hear, and the phones are ringing nonstop.", c: [
      { t: "Post: security incident, Finance share is down, report odd mails, next update 09:00", p: 20, f: "Honest, short and with a next-update time. Staff know what to do and when to look again." },
      { t: "Send all staff the ransom note and the technical details, so they know what to look for", p: 5, f: "Too much detail helps nobody, and the note itself may contain attacker links." },
      { t: "Tell staff to be patient, and give the first news when Security knows how it happened", p: 0, f: "That can take days. Rumours fill the silence, and staff keep opening the share." }
    ] },
  { s: "09:10. The note demands 40 bitcoin within 72 hours. A manager asks if paying would be quicker.", c: [
      { t: "Advise against paying, because there's an offline backup to restore from", p: 20, f: "Paying funds crime and gives no guarantee. A clean offline backup is the way out." },
      { t: "Advise paying today, because a restore may well take longer than the 72 hours", p: 0, f: "The key may not work, the data may leak anyway, and you are now known as a payer." },
      { t: "Mail the attacker and ask them to unlock one file, as proof that they can", p: 3, f: "Contact with criminals is for management, legal and specialists, not the desk." }
    ] },
  { s: "13:30. Entry point found: a VPN account without MFA whose password was stolen. Sunday's offline backup is clean.", c: [
      { t: "Disable the account, require MFA on the VPN, rebuild FS02 clean and then restore", p: 20, f: "Close the door, rebuild clean, restore and check before users go back in." },
      { t: "Disable the account, reset all VPN passwords, restore Sunday's backup onto FS02", p: 5, f: "The attacker's tools may still be on that server. Rebuild it clean first." },
      { t: "Reset the user's password, run a full virus scan on FS02, then open the share", p: 2, f: "Without MFA the same trick works again. And a clean scan doesn't prove that FS02 is clean." }
    ] },
  { s: "Next day. Files are back and Finance is working. What now?", c: [
      { t: "Ask the privacy officer about reporting a data leak, then hold a blameless review", p: 20, f: "Data may have left the building, and the GDPR gives you 72 hours to report that. The review gives actions like MFA everywhere and tested offline backups." },
      { t: "Hold a blameless review, and skip the report because all files have been restored", p: 8, f: "Restored files don't undo a possible leak. Reporting may still be required, within 72 hours." },
      { t: "Thank the teams, close the incident and ask everybody not to talk about it outside", p: 0, f: "Hiding a breach can break the law and repeats the same mistakes." }
    ] }
];

const incidentMail = [
  { s: "08:40. Mail from outside stopped arriving 20 minutes ago. Internal mail still works. Twelve calls and counting.", c: [
      { t: "Declare a major incident, open a bridge and check the Microsoft 365 service health page", p: 20, f: "One person coordinates, and the vendor page quickly tells you whether it is their side or yours." },
      { t: "Open an urgent case with Microsoft, and wait for their answer before you do anything else", p: 8, f: "Their queue can take hours, and nobody is coordinating on your side." },
      { t: "Have callers restart Outlook and look in the junk folder, and note who still misses mail", p: 2, f: "Outlook is fine: internal mail works. The mail from outside never reaches the mailbox." }
    ] },
  { s: "08:55. Service health shows Exchange Online is healthy. Staff ask on Teams whether customers can still reach them.", c: [
      { t: "Post: mail from outside is delayed, internal mail works, call urgent customers, next update 09:30", p: 20, f: "A workaround and a time. People stop guessing and calls drop." },
      { t: "Answer the questions in Teams one by one, each with a reply that fits", p: 5, f: "You spend the incident typing instead of coordinating." },
      { t: "Hold the message until the cause is known, so that you don't have to correct it later", p: 0, f: "Staff think that nobody is on it and keep calling. You can say what works before you know the cause." }
    ] },
  { s: "09:10. The change log shows last night's work on the mail gateway: a renewed certificate. Since then Microsoft 365 rejects the TLS connection because the new certificate has the wrong host name.", c: [
      { t: "Put the old certificate back for now, because it's valid until Friday", p: 20, f: "That's the rollback plan from the change record, and it restores mail now. The correct certificate goes in through a new planned change." },
      { t: "Order a certificate with the right host name, and install it as soon as it arrives", p: 8, f: "That can take hours, while the old certificate still works for days." },
      { t: "Turn off TLS on the connector until the right certificate arrives", p: 2, f: "You swap an outage for a security hole, and the connector may still refuse." }
    ] },
  { s: "09:40. Rollback done. The gateway queue is starting to drain.", c: [
      { t: "Send test mails from outside, and watch until the queue is empty before you post \"solved\"", p: 20, f: "Verified before you call it fixed." },
      { t: "Post \"solved\" when the first mail from outside comes in, and close the bridge after that", p: 8, f: "Hundreds of mails are still queued. Check they all deliver first." },
      { t: "Post \"solved\" and ask users to report the mails that they still miss at the end of the day", p: 3, f: "Users should not be your monitoring. Look at the queue yourself first." }
    ] },
  { s: "Two days later. Time to review the outage.", c: [
      { t: "Hold a blameless review, and add a mail test after each gateway change", p: 20, f: "The fix is in the process, so the next renewal goes smoothly. An alert before a certificate expires helps too." },
      { t: "Allow no more changes on the gateway, so that this fault can't come back", p: 3, f: "Then the old certificate expires on Friday and mail stops again." },
      { t: "Have the engineer explain to all staff what went wrong and say sorry for it", p: 0, f: "Blame teaches people to hide mistakes next time." }
    ] }
];

const phishing = [
  { from: "IT Helpdesk <it-support@contoso-helpdesk.com>", subj: "Your mailbox is full: verify within 24 hours", body: "Your mailbox has reached its limit. Verify your account now or lose incoming mail.", link: "http://contoso-helpdesk.com.verify-login.ru/owa", v: "Phishing", why: "Look-alike domain, urgency, and the link really goes to verify-login.ru." },
  { from: "Payroll <payroll@contoso.com>", subj: "November payslips are available", body: "Your payslip is ready in the HR portal. Sign in as usual.", link: "https://hr.contoso.com/payslips", v: "Legit", why: "Internal sender, expected message, link to the known HR portal, no pressure." },
  { from: "Dirk van Leeuwen CEO <ceo.contoso@gmail.com>", subj: "Are you at your desk?", body: "I need you to buy gift cards for a client today. Keep it quiet, I'll explain later.", link: "", v: "Phishing", why: "CEO fraud: free webmail address, secrecy, gift cards." },
  { from: "Microsoft 365 Message center <no-reply@microsoft.com>", subj: "Planned maintenance: Exchange Online", body: "Planned maintenance for your tenant on Saturday 02:00 to 04:00 UTC. No action needed.", link: "https://admin.microsoft.com", v: "Legit", why: "Real domain, no action asked, links to the real admin portal." },
  { from: "Accounts <invoices@northwind-supplies.com>", subj: "Updated bank details for our invoices", body: "Please use our new bank account for all payments from today. The old account is closed.", link: "", v: "Phishing", why: "Changed bank details by email is the classic invoice fraud, even from a known supplier whose mailbox may be hacked. Verify by phone on a known number." },
  { from: "Parcel service <track@parcel-track-delivery.info>", subj: "Your parcel is on hold", body: "Pay a €1.99 customs fee to release your parcel.", link: "http://parcel-track-delivery.info/pay", v: "Phishing", why: "Tiny fee to harvest card details, from an odd domain." },
  { from: "IT Service Desk <servicedesk@contoso-it.com>", subj: "Your password expires today", body: "Your Contoso password expires in 2 hours. To keep your current password, confirm it on the page below.", link: "https://contoso.com.login-verify.net/keep-password", v: "Phishing", why: "The sender is contoso-it.com, not contoso.com, and the link really goes to login-verify.net. IT never asks you to confirm a password." },
  { from: "Billing <billing@fabrikam-invoicing.example>", subj: "Overdue invoice INV-20931: scan to pay", body: "Your invoice is 14 days overdue. Scan the QR code in the attached PDF with your phone to pay and avoid a late fee.", link: "", v: "Phishing", why: "A QR code hides the link and moves you to a phone without company protection. Unknown supplier and pressure about fees." },
  { from: "Microsoft account team <account-security@micros0ft-support.com>", subj: "Action required: approve your sign-in requests", body: "We are upgrading your MFA. You will get several sign-in prompts on your phone in the next few minutes. Approve them all to keep access.", link: "", v: "Phishing", why: "MFA fatigue: the attacker already has your password and hopes you approve a prompt. Never approve a sign-in you did not start. Note the zero in micros0ft." },
  { from: "Anouk Visser via OneDrive <no-reply@onedrive-sharefile.com>", subj: "Anouk shared \"Q4 bonus overview.xlsx\" with you", body: "Open the document below. You may need to sign in with your Microsoft 365 account first.", link: "https://onedrive-sharefile.com/s/q4-bonus/login", v: "Phishing", why: "Real sharing mails come from Microsoft and open on contoso.sharepoint.com. A bait topic plus a login page on a look-alike domain." },
  { from: "Lars de Groot <lars.degroot@contoso.com> (reply-to: lars.degroot@contoso-mail.example)", subj: "New bank account for my salary", body: "Hi, I switched banks. Can you change my salary account before Friday's payroll run? The new details are in the attached form. I am in meetings all day, so email only please.", link: "", v: "Phishing", why: "The reply-to goes outside Contoso, bank changes come in by email, and \"email only\" blocks the callback you should make." },
  { from: "Teams Voice <voicemail@contoso-voip.com>", subj: "New voicemail (0:42) from an external caller", body: "You have a new voicemail. Open the attachment Play_Voicemail.htm to listen.", link: "", v: "Phishing", why: "Voicemail does not arrive as an .htm file. That file opens a fake login page, and the domain is not ours." },
  { from: "Contoso HR <hr@contoso.com>", subj: "Reminder: plan your holiday leave", body: "Please enter any leave between 24 December and 2 January in the HR portal by 1 December, so teams can plan cover.", link: "https://hr.contoso.com/leave", v: "Legit", why: "Internal sender, an expected yearly reminder, and a link to the known HR portal. No pressure, no password request." },
  { from: "IT Service Desk <servicedesk@contoso.com>", subj: "Planned maintenance: file servers Saturday 22:00", body: "The file servers will be offline on Saturday from 22:00 to 02:00 for updates. Close any files on the shares before you leave on Friday. No other action needed.", link: "", v: "Legit", why: "Our own domain, a normal maintenance notice, no link and no login asked." },
  { from: "Fabrikam Support <support@fabrikam.example>", subj: "Case FAB-4471 resolved: storage array power supply", body: "Our engineer replaced the faulty power supply in your storage array under warranty. Reply to this email if the fault returns.", link: "", v: "Legit", why: "A known supplier on its correct domain, matching a case you opened, asking nothing." },
  { from: "Contoso Security <security@contoso.com>", subj: "Thanks for reporting a suspicious email", body: "The message you reported was phishing. We removed it from all mailboxes. Thank you for using the Report button. No further action needed.", link: "", v: "Legit", why: "Our own Security team, replying to something you did, with no link and no request." }
];

const exam4 = [
  {"q": "A change request has no way back described. You…", "a": ["Send it back for a rollback plan", "Approve it, if last night's backup ran", "Approve it for a quiet weekend", "Reject it and close the request"], "why": "The idea may be fine. Without a way back, a failed change becomes an outage."},
  {"q": "Which change is a standard change?", "a": ["A monthly routine with known steps and low risk", "A large change that the CAB has approved", "A small change that is done for the first time", "A patch for an attack that is going on now"], "why": "Standard changes are approved in advance because the risk is known. The attack is an emergency change."},
  {"q": "A new technician closes tickets fast, but many are reopened. What do you do first?", "a": ["Look at some tickets together and coach on notes and checks", "Give them fewer tickets a day, with more time for each one", "Have a colleague check each ticket before it's closed", "Send the whole team the rules for closing tickets again"], "why": "Reopened tickets show what's missing. Looking at real examples together teaches the most."},
  { q: "Incident vs problem:", a: ["An incident restores service; a problem finds and removes the root cause", "An incident is reported by a user; a problem is found by monitoring", "An incident turns into a problem when it takes longer than the SLA allows", "An incident is about hardware; a problem is about software and settings"], why: "Fix it now (incident), make sure it doesn't come back (problem)." },
  { q: "During a major incident, the first goal is…", a: ["Restore service and keep people informed", "Find the root cause and write it down", "Find out which change caused the outage", "Replace the part that failed with a new one"], why: "Root cause comes after service is back." },
  { q: "Why change management?", a: ["To reduce the risk of changes breaking things, with review and a rollback plan", "To make sure that changes happen at night, when the fewest people are working", "To have a list of all devices and the links between them, for when one fails", "To get a service back as fast as possible after an outage, with a workaround"], why: "Most outages start with a change." },
  { q: "Shift-left means…", a: ["Moving fixes closer to the user: self-service, L1 and knowledge articles", "Moving tickets to the specialists sooner: L1 only takes down the details", "Moving work to an outside supplier: the own team keeps the projects", "Moving changes to the start of the week, with more days left to repair them"], why: "Cheaper and faster for everyone." },
  { q: "A known error is…", a: ["A problem with a documented root cause and workaround", "An incident that several users have reported today", "A fault that the supplier has found and repaired", "An error code that's explained in the maker's manual"], why: "Documented so L1 can apply the workaround straight away." },
  { q: "A blameless post-incident review exists to…", a: ["Learn and improve the system without punishing people", "Close the incident and leave the cause for later", "Check whether the team kept to the SLA that day", "Restore the service before the next working day"], why: "People only report honestly when they feel safe." },
  { q: "Mean time to resolve (MTTR) measures…", a: ["Average time from report to fix", "Average time between two outages", "Average time to the first response", "Average length of a call with a user"], why: "Track it alongside first-response time and CSAT." },
  { q: "Your team keeps breaching P3 SLAs on Mondays. Best first move?", a: ["Look at the data: volume, ticket types and staffing on Mondays", "Raise the priority of the tickets that come in on Mondays", "Agree on a longer SLA for Mondays with the customer", "Add one person on Mondays, and see after a month whether it helped"], why: "Measure first, then fix the cause: staffing, a recurring fault, or a missing knowledge article." },
  { q: "In ITIL 4, the service value chain is…", a: ["Activities that turn demand into value", "A price list of every IT service on offer", "The order in which the desk handles tickets", "A map of which servers depend on others"], why: "Plan, improve, engage, design and transition, obtain or build, and deliver and support." },
  { q: "The guiding principle \"Start where you are\" means…", a: ["Reuse what already works before building new", "Replace old processes and start from zero", "Begin with the oldest ticket in the queue", "Begin in the team where the fault was found"], why: "Look at what exists first. Starting over wastes what already works." },
  { q: "An OLA is an agreement between…", a: ["Two internal teams of the same company", "IT and an outside supplier it pays for", "IT and the customers who use a service", "A customer and its own end users"], why: "SLA with the customer, OLA between internal teams, underpinning contract (UC) with a supplier." },
  { q: "Which change type is low risk, pre-authorised and follows a fixed procedure?", a: ["Standard change", "Normal change", "Emergency change", "Major change"], why: "It is still logged but skips review each time. Normal changes are assessed and authorised one by one." },
  { q: "A firewall must be patched tonight against a flaw that is being exploited right now. Which change type?", a: ["Emergency change", "Standard change", "Normal change for next week's CAB", "Service request for the network team"], why: "Emergency changes are still authorised and recorded, just faster, often by an emergency CAB." },
  { q: "A user orders a second monitor through the self-service catalogue. In ITIL terms that is…", a: ["A service request", "A low-priority incident", "A known error", "A normal change"], why: "Nothing is broken. It is a request for something standard. An incident is an unplanned interruption." },
  { q: "First contact resolution drops from 70% to 55%. Most useful first check?", a: ["Which ticket types are now escalated, and why", "Whether the phones and chat had outages this month", "Which technician has the lowest score now", "Whether the SLA targets were set too high"], why: "Often a new fault or a missing knowledge article. Find it, write it up, and L1 can solve it again." },
  { q: "The ITIL continual improvement model starts with which question?", a: ["What is the vision?", "Did we get there?", "Where are we now?", "How do we keep the momentum going?"], why: "Then: where are we now, where do we want to be, how do we get there, take action, did we get there, keep the momentum." },
  { q: "Someone moves from Finance to Sales. What happens to their access?", a: ["Remove Finance access and add Sales access", "Keep Finance access and add Sales access", "Keep Finance access until the next yearly check", "Disable the account and create a new one"], why: "Movers who keep old rights collect access they no longer need. Joiners, movers and leavers each need an access check." },
  { q: "A user typed their password on a phishing page. What do you do first?", a: ["Reset the password and revoke their sessions", "Delete the email and block the sender", "Run a virus scan and wait for the result", "Ask for the link and report the website"], why: "Then check the sign-in logs and look for new forwarding or inbox rules the attacker may have set." },
  { q: "New tickets per week stay flat, but the backlog grows every week. This means…", a: ["Fewer tickets get resolved than come in", "More users are reporting problems than before", "The SLA targets are set far too strict", "The ticket tool counts closed tickets twice"], why: "Backlog grows when output is below intake. Look at capacity, blockers and tickets waiting on others." },
  { q: "Every SLA target is green, but CSAT keeps falling. What does that suggest?", a: ["The targets miss what users care about", "The SLA targets are too hard to reach", "The SLA report counts tickets twice", "The desk needs more people on the phone"], why: "A watermelon SLA: green outside, red inside. Ask users what matters and measure that." }
];

/* ---------- Stages ---------- */
/* ---------- the job interview (stage 1): what helpdesk interviewers really ask ---------- */
const interviewQs = [
  { s: "A user calls: \"The internet is down.\" Walk me through what you do.", c: [
    { t: "I ask what works and what doesn't, and whether colleagues have it too. Then I test the most likely cause.", p: 3, f: "This is what they want to hear: scope first, then a theory, then a test. The answer matters less than the order." },
    { t: "I have them restart the router first, because that solves most problems with the internet.", p: 0, f: "You would cut off a whole office for what may be one broken bookmark. Ask before you touch anything." },
    { t: "I check the IP address, the gateway and the DNS server of the PC, in that order, and fix what is wrong there.", p: 1, f: "Good checks, but you started in the middle. Find out what is really broken and for whom first." }] },
  { s: "Tell me about a time you had to deal with a difficult person.", c: [
    { t: "A customer shouted about a late repair. I let him finish, gave a new date and called him myself that day. He came back later.", p: 3, f: "Situation, task, action, result. A real, small story beats a big claim. It doesn't have to come from IT." },
    { t: "I stay calm and patient with people. I listen well and they notice that, so it hardly ever gets difficult with me.", p: 0, f: "They asked for an example, and this is a list of good qualities. Nobody can check it. Tell one small thing that really happened." },
    { t: "A colleague often left his work to me. It went on for months, so in the end I told my manager and it was solved.", p: 1, f: "Honest, and a real example. But your manager solved it. Pick a story where you did something yourself." }] },
  { s: "What do you do when you don't know the answer?", c: [
    { t: "I look in the knowledge base and search the exact error text. After a set time I ask a colleague and note what worked.", p: 3, f: "Everyone gets stuck. They want to hear that you have a method and a time limit, and that you share the answer." },
    { t: "I keep searching until I've found it myself. That way I learn the most, and I don't keep my colleagues from their own work.", p: 1, f: "Persistence is nice, but the user is waiting. A time limit before you ask is the professional part." },
    { t: "I pass it on to the second line straight away, so that the user gets someone who does know the answer.", p: 0, f: "Then the first line adds nothing. Try what you can, write it down, then escalate." }] },
  { s: "Three tickets arrive together: a director's mouse, a whole team without email, and a new password request. What goes first?", c: [
    { t: "The team first, many people can't work. Then the password, then the mouse. I tell the director when I'll come.", p: 3, f: "Impact times urgency, said out loud, plus a message to the person who has to wait." },
    { t: "The director first, because their time costs the company the most. Then the team, and after that the new password.", p: 0, f: "Some companies have a VIP rule. Without one, a whole team that can't work outranks one mouse." },
    { t: "The password first, because that takes one minute. Then the team, and the mouse comes last.", p: 1, f: "Quick wins are tempting, but you'd be choosing by effort. Choose by impact." }] },
  { s: "Explain DNS to someone who knows nothing about computers.", c: [
    { t: "It's the phone book of the internet. You type a name, it looks up the number, and your computer calls that number.", p: 3, f: "Short, one picture, no jargon. They are testing how you talk to users, not whether you know DNS." },
    { t: "It resolves hostnames to IP addresses. Your PC sends a query to a resolver, and that returns the right record.", p: 1, f: "Correct, and useless for the person who asked. Read the question: someone who knows nothing." },
    { t: "It's a part of the network that we look after for you. If it's broken, a website doesn't open and you call us.", p: 0, f: "That says who looks after it, not what it does. It sounds as if you can't explain it, or don't want to." }] },
  { s: "A manager you know well calls: \"I forgot my password. Just reset it, I'm in a hurry.\" What do you do?", c: [
    { t: "I call back on the number in the directory first, as with every reset, and say that it protects the account.", p: 3, f: "The rule only works without exceptions. Attackers use exactly this script." },
    { t: "I reset it and have it changed at the next sign-in. I know the voice, and a manager in a hurry shouldn't have to wait.", p: 0, f: "Voices can be faked, and a rushed manager is the oldest trick there is." },
    { t: "I say that I can't do that by phone, and ask the manager to come to the desk with a badge, so that I can see who it is.", p: 1, f: "Safe, but not helpful. Offer the check that works by phone." }] },
  { s: "You have no work experience in IT. Why should we hire you?", c: [
    { t: "I built a small lab at home with a server and two PCs. I can show you my notes on what broke and how I fixed it.", p: 3, f: "Proof beats promises. Keep notes and photos of what you build or repair at home, and bring them." },
    { t: "I learn fast and I love computers. I help my family and friends with theirs, and I like to try out whatever is new.", p: 1, f: "Every candidate says it. Follow it with one thing you repaired or learned last month, and how." },
    { t: "I finished an online course and played a helpdesk game to the end, with high scores in most of the quizzes.", p: 0, f: "Good practice, weak proof. Say what you did with your own hands." }] },
  { s: "What do you write in a ticket when you close it?", c: [
    { t: "The cause, what I did, and how the user confirmed that it works.", p: 3, f: "Cause, action, confirmation. Interviewers notice when someone sees notes as part of the fix." },
    { t: "That it's solved, on which date, and how much time I spent on it.", p: 0, f: "The next technician still doesn't know what was wrong or what you did. In three months, neither do you." },
    { t: "Everything I tried, step by step, with the screenshots and error texts.", p: 1, f: "Better too much than nothing, but nobody reads two pages. Cause, action, confirmation." }] },
  { s: "A colleague gives a user the wrong advice while you're listening. What do you do?", c: [
    { t: "I tell the colleague quietly right after the call, so they can call the user back and correct it.", p: 3, f: "The user gets the right answer and the colleague keeps face." },
    { t: "I leave it with my colleague. It's their ticket, and the user calls again if it doesn't work.", p: 0, f: "The user is one of yours too, and now spends time on advice that you know is wrong." },
    { t: "I ask for the phone during the call and give the right advice myself, so the user is helped at once.", p: 1, f: "The user is helped, but you embarrassed a colleague in front of a customer. Right after the call is soon enough." }] },
  { s: "Where do you want to be in three years?", c: [
    { t: "Good at first-line work first. After that systems administration, so I study networking in the evenings.", p: 3, f: "Ambition plus respect for the job you're applying for. That's what they check." },
    { t: "Leading a team, I hope. For me the helpdesk is a short step, and I'd like to move on within a year.", p: 0, f: "Ambition is fine, but you just said that you don't really want this job. Say first what you want to learn in it." },
    { t: "I don't know yet. There's a lot in IT that I like, so I'll see what comes along here and decide later on.", p: 1, f: "Honest, but it sounds like you'll leave at the first offer. Name one direction." }] },
  { s: "A PC won't turn on at all. What do you check?", c: [
    { t: "The socket and the cable first, then the switch on the power supply, then a spare power supply.", p: 3, f: "Outside to inside, cheap to expensive, one change at a time." },
    { t: "I put in another motherboard. When no light and no fan comes on, it's the board most of the time.", p: 0, f: "No light and no fan first of all means: no power. That's cheap to check, and a board is the most expensive guess." },
    { t: "I open the case, look for something burnt or loose, and push all the plugs on the board in again.", p: 1, f: "Sometimes right, but half of these calls end at the wall socket." }] },
  { s: "Do you have any questions for us?", c: [
    { t: "What does a normal day look like, and how do new people learn the systems here?", p: 3, f: "Shows interest, and the answers tell you whether you want to work there." },
    { t: "No, you explained it all very clearly, and I've read everything on your website.", p: 0, f: "The most common missed chance. Prepare three questions, also for when everything is clear." },
    { t: "How many days off do I get, and after how many months can I ask for a higher salary?", p: 1, f: "Fair questions, but keep them for when they make an offer." }] }
];

/* ---------- on the phone (stage 2): whole conversations ---------- */
const calls = [
  [ { who: "Anneke, works from home", s: "Finally! I've been on hold for twenty minutes. Nothing works and I have a client meeting at eleven!", c: [
      { t: "I'm sorry you had to wait. Let's get you into that meeting. What's on your screen now?", p: 3, f: "One apology, a shared goal, one question. That takes the heat out of a call." },
      { t: "Sorry, it's very busy here this morning and we're short of people. What exactly is the problem?", p: 1, f: "True, but nobody ever calmed down because the desk is busy." },
      { t: "I understand, but please calm down first. Then we can go through it together, one step at a time.", p: 0, f: "\"Calm down\" has the opposite effect every time." }] },
    { s: "It says \"VPN connection failed\". Yesterday it was fine.", c: [
      { t: "Can you open a normal website on that laptop, like a news site?", p: 3, f: "One small test splits the problem in half: her own internet, or our VPN." },
      { t: "Which version of the VPN client is on your laptop? It's under About.", p: 1, f: "Maybe useful later. But it splits nothing: after the answer you still don't know where the fault is." },
      { t: "I'll look at your laptop from here and install the VPN client again.", p: 0, f: "Fifteen minutes of work on a guess, with a meeting at eleven. First find out where the fault is." }] },
    { s: "No, the news site doesn't open either. Oh. And my phone is on 4G, so I didn't notice.", c: [
      { t: "Then it's your internet at home. Turn on the hotspot of your phone, connect the laptop to it, and I'll stay on the line.", p: 3, f: "First get her working, then fix the cause. A workaround is a real answer." },
      { t: "Then it's your internet at home, and not our VPN. That's something for your provider, so please call them first.", p: 0, f: "Correct, and you leave her without a meeting. First get her working, then look for the cause." },
      { t: "Then it's your internet at home. Restart your router, wait five minutes, and call us back if it still doesn't work.", p: 1, f: "Good step, but if it fails she's on hold again at five to eleven." }] },
    { s: "Okay, the hotspot works, and the VPN is green! What about my own internet?", c: [
      { t: "After the meeting, take the router off power for thirty seconds. I'll call you at two to hear if it works.", p: 3, f: "Clear next step, who does what, and a moment to check. If the router stays dead, it's one for her provider." },
      { t: "We don't support routers at home, I'm afraid. Your provider has a help page with the steps.", p: 1, f: "Your company may not support home routers, but one tip and one call cost almost nothing." },
      { t: "The hotspot works well, so you can use that for the rest of the week. Then there's no hurry with the router.", p: 0, f: "Her data bundle runs out, and she calls back with the same fault. Nobody has looked at the cause." }] },
    { s: "Two o'clock is fine. Thank you, you saved my meeting.", c: [
      { t: "Good luck. I'll note what we did, and the ticket stays open until I've called you at two.", p: 3, f: "Not closed until it's confirmed. And you wrote down a promise, so keep it." },
      { t: "Good luck. You can work again, so I'll close the ticket and note the hotspot as the solution.", p: 0, f: "Her own internet is still broken. The hotspot is a workaround, and the next call would start from zero." },
      { t: "You're welcome, glad I could help. Good luck in your meeting, and have a nice day!", p: 1, f: "Friendly, but tell her what happens next: the ticket stays open until you've called her." }] } ],
  [ { who: "\"Mark de Boer\", says he is the finance director", s: "Mark de Boer, finance. I'm at the airport, my phone died, and I need a new password. Now, please.", c: [
      { t: "I can help you with that. First I'll call you on the number we have for you, as with every reset.", p: 3, f: "Friendly, quick and no exception. The process says no, not you." },
      { t: "Of course, Mr de Boer. I'll set a temporary password, and you change it when you sign in.", p: 0, f: "You just gave an unknown caller the finance director's account." },
      { t: "I can help you with that. What are your employee number and date of birth, so I know that it's you?", p: 1, f: "A start, but details like that are easy to find or steal. A callback is stronger." }] },
    { s: "Are you listening? My phone is dead. You can't call me. I'm boarding in ten minutes!", c: [
      { t: "I understand you're in a hurry. I'll ask your manager or assistant to confirm that it's you. That takes two minutes.", p: 3, f: "Hurry plus \"the check is impossible\" is the pattern of an attack. Offer another check, not a shortcut." },
      { t: "I understand you're boarding soon. I'll reset it now, and we'll do the check as soon as you're back in the office.", p: 0, f: "Once is all an attacker needs. A check afterwards comes too late." },
      { t: "Then I can't help you by phone, I'm afraid. Please come to the desk when you're back in the office.", p: 1, f: "Safe, but if he's real he's stuck. Always offer another way to prove it." }] },
    { s: "This is ridiculous. What's your name? I'll make sure you're out of a job tomorrow.", c: [
      { t: "My name is on the ticket. I do this check for each caller, and it protects your account.", p: 3, f: "Calm, no argument, and you turn the rule into something that protects him." },
      { t: "I'm sorry, I didn't want to make it difficult. I'll reset it now and make a note of it.", p: 0, f: "Threats are a tool too. A real director may be cross for a day. A stolen account costs months." },
      { t: "I don't accept threats. I'm doing my job here, and you can complain to my manager.", p: 1, f: "Understandable, but now it's a fight. Stay with the process and say what it protects." }] },
    { s: "Forget it. I'll do it myself. (He hangs up.)", c: [
      { t: "I note the number and time, call the real Mark on his known number, and report it to security.", p: 3, f: "If it was him, he knows why. If it wasn't, the next desk employee is warned within minutes." },
      { t: "I close the ticket, with a note that the caller hung up and that no password was reset.", p: 0, f: "The attacker is dialling your colleague right now." },
      { t: "I tell the colleagues around me what happened, so they know what to do if he calls again.", p: 1, f: "Good instinct, but security has to know, and so does Mark." }] },
    { s: "Security calls back: Mark was in a meeting all morning. It was an attack. What do you do now?", c: [
      { t: "I look for other calls or resets for his account, and we warn the whole desk.", p: 3, f: "One try is rarely alone. Your note becomes the warning that stops the next one." },
      { t: "I close the ticket as solved, because no password was given and the account is safe.", p: 0, f: "You stopped this one. The next call may already be ringing at a colleague's desk." },
      { t: "I reset Mark's password to be safe, and explain it to him when his meeting is over.", p: 1, f: "Not wrong, but the password never leaked. Look for other attempts first." }] } ],
  [ { who: "Henk, warehouse, not a computer person", s: "The label thing isn't doing anything. I pressed all the buttons.", c: [
      { t: "Is that the label printer next to the scale, Henk? Which light or message do you see?", p: 3, f: "Use his words, confirm which device, and ask what he sees." },
      { t: "Which buttons did you press, Henk, and in what order? Then I know what I have to undo first.", p: 1, f: "Sounds like blame. You need it later, but not as the first question." },
      { t: "Can you give me the hostname or the IP address of the printer, Henk? Then I'll look at it from here.", p: 0, f: "He calls it \"the label thing\". This question ends the conversation." }] },
    { s: "Yes, that one. There's a red light, it blinks.", c: [
      { t: "That helps. Often the labels are stuck. Can you open the lid and tell me how the roll looks?", p: 3, f: "One step at a time, and you say why you ask." },
      { t: "Red means that there's a fault, so I'll send a colleague to look at it. That can take an hour.", p: 1, f: "Sometimes needed, but the warehouse stands still for an hour over a roll of labels." },
      { t: "That helps. Turn the printer off, wait ten seconds and turn it on again. Is the light still red?", p: 1, f: "Could work, but the light is telling you something. Look first." }] },
    { s: "The roll is new. But the paper sits a bit crooked, I think.", c: [
      { t: "Take the roll out, put it back so the paper runs straight between the two guides, and close the lid until it clicks.", p: 3, f: "Short sentences, things he can see, and a clear end: until it clicks." },
      { t: "Then it has to learn the new roll. Go to the menu, choose Media, and calibrate the sensor for the size of the gap.", p: 0, f: "A good step for another fault. Here the paper is crooked, and Henk doesn't know these words." },
      { t: "Well spotted, that could be it. Can you put the paper straight and then see whether the light changes?", p: 1, f: "He might try, but how to do that is exactly what he called about. Tell him where the paper goes, and how he knows it's right." }] },
    { s: "The light is green now. Is that good?", c: [
      { t: "That's good. Print one label to be sure, and tell me what comes out.", p: 3, f: "A green light isn't proof. A label is." },
      { t: "Yes, that's good, then it's solved. I'll close the ticket. Bye, Henk!", p: 1, f: "Probably, but a crooked print means another call in five minutes." },
      { t: "Green means that the printer is on and that there's paper in it again.", p: 0, f: "That's what the light says. Nobody has seen a label yet, and he still doesn't know what to do next." }] },
    { s: "It prints! Can I do that myself next time?", c: [
      { t: "Yes. Red light: open the lid, paper straight, close until it clicks. I'll send a card with a picture for on the printer.", p: 3, f: "You just prevented the next ten calls. That's called shift-left." },
      { t: "It's better to call us when it happens. Then we go through it together, and we know for sure that it's done right.", p: 0, f: "You make him dependent and your queue longer." },
      { t: "Yes, of course. You've seen how it goes now, so next time you can do the same thing without having to call us.", p: 1, f: "Friendly, but by next month he has forgotten the steps. Give him something to look at." }] } ],
  [ { who: "Priya, marketing", s: "My computer is just slow. Everything. It drives me crazy.", c: [
      { t: "That's annoying. When did it start, and is it always slow or only with certain things?", p: 3, f: "\"Slow\" is not a problem you can fix yet. Since when and with what makes it one." },
      { t: "That's annoying. How much memory does it have, and what kind of processor is in it?", p: 0, f: "She can't answer that, and you can look it up yourself." },
      { t: "That's annoying. The laptop is probably getting old, so I'll ask for a new one for you.", p: 0, f: "An expensive way to skip the diagnosis." }] },
    { s: "Since Monday, I think. Mostly when I open files. Browsing is okay, actually.", c: [
      { t: "Are those files on your laptop itself, or on the shared drive?", p: 3, f: "Now it's about where the files are, not about the laptop. Two questions and the problem is half the size." },
      { t: "Did you install something on Monday, or was there an update that day?", p: 1, f: "Good question, but the clue is in the files. Follow it first." },
      { t: "Can you restart the laptop and then open one of those files again?", p: 1, f: "Never harmful, but you lose the trail she just gave you." }] },
    { s: "The shared drive! Now you mention it, my colleague complained about it too.", c: [
      { t: "Then it isn't your laptop. I'll check if more people have it. Which folder is it, and how long does a file take?", p: 3, f: "Two people is a pattern. Now collect facts the server team can use." },
      { t: "Then I'll clean up your laptop first, so we can rule that out. After that we'll look at the shared drive.", p: 0, f: "Her colleague has it too, so it isn't her laptop. That's half an hour of work that can't help." },
      { t: "Then it's something for the server team. I'll give them your name, and they'll look at it when they can.", p: 1, f: "Right team, but send them facts: which folder, how slow, since when, how many people." }] },
    { s: "The Campaigns folder. Almost a minute per file. What should I do now?", c: [
      { t: "Work on a copy on your laptop today and put it back tonight. I'll call you before four with news.", p: 3, f: "She can work, and she knows when she'll hear something." },
      { t: "The server team is working on it now. You can leave the file open and wait until the drive gets faster.", p: 0, f: "They aren't yet: you haven't sent it. And she can't work." },
      { t: "Try it again later today, when fewer people use the drive. Call us back if it's still slow.", p: 1, f: "Later when? She still can't work now. A time and a workaround are worth more." }] },
    { s: "Perfect. By the way, my password is Campaign2026, in case you need it.", c: [
      { t: "Thanks, but keep it to yourself, we never need it. Change it today, I'll show you where.", p: 3, f: "Kind and clear. A password that was said out loud has to go." },
      { t: "Thanks, I'll put it in the ticket, so that a colleague can test the folder with it.", p: 0, f: "Now everyone who can read tickets has her password." },
      { t: "Thanks, but I don't need it and I won't write it down. You can go on using it, it stays between us.", p: 1, f: "Well meant, but a password that was said out loud has to go. Let her change it today." }] } ]
];

/* ---------- write it down (stage 2): the checker looks for facts, not for style ---------- */
const writing = [
  { kind: "Ticket note", title: "Close this ticket", facts: ["Sara, Finance. Outlook asked for her password every few minutes.", "An old saved credential was still in Credential Manager.", "You removed it and she signed in again.", "She worked for ten minutes without a prompt."],
    need: [["What the user reported", "prompt|password|asked|asking|pop"], ["The cause", "old|stale|saved|stored|credential|remembered|cached"], ["What you did", "remov|delet|clear|took (it )?out|got rid|erase"], ["How you know it works", "confirm|test|check|verif|no (more|new|further)|without|ten min|10 min|works|fine now|solved"]],
    model: "Outlook kept asking Sara for her password. Cause: an old saved credential in Credential Manager. Removed it and she signed in again. Confirmed: ten minutes of work without a new prompt." },
  { kind: "Ticket note", title: "Escalate this ticket to the network team", facts: ["Eight people on the second floor have no network since 09:10.", "First floor works. Cables and wall sockets are fine.", "All eight laptops get an address starting with 169.254.", "Orders can't be processed. You already warned the team lead."],
    need: [["Who and how many", "eight|8|second floor|2nd floor"], ["Since when", "0?9[:.h]10|ten past nine"], ["What you found", "169\\.254|169|no (ip |network )?address|dhcp|apipa|self-assigned"], ["What you ruled out", "first floor|1st floor|other floor|cable|socket|wall|network point"], ["The business impact", "order|sales|customer|can'?t work|cannot work|revenue"]],
    model: "Eight users on the second floor have no network since 09:10. All get a 169.254 address, so DHCP doesn't reach them. Ruled out: cables and wall sockets are fine and the first floor works. Impact: orders can't be processed. Team lead is informed." },
  { kind: "Mail to a user", title: "Explain the fix without jargon", facts: ["Tom couldn't open any website.", "His laptop used the wrong DNS server, set by an old home router app.", "You corrected the setting and removed the app.", "If it happens again he should call you."],
    need: [["What was wrong, in his words", "web ?site|site|internet|page|online|browser"], ["Why, simply", "setting|app|program|look|wrong place|router"], ["What you did", "correct|chang|remov|fix|set |took|uninstall|delet|reset|put back"], ["What to do if it returns", "call|ring|phone|let me know|tell me|contact|reach|mail me|message me|send me|text me|tell us|let us know|ask me|ask us|come (to|by)|drop by|log a ticket|ticket"]],
    avoid: ["dns", "dhcp", "server", "cache", "ip address", "resolver"],
    model: "Hi Tom, websites didn't open because an old app had changed a setting on your laptop, so it looked for them in the wrong place. I corrected the setting and removed the app. Everything opens again now. If it ever happens again, please call me right away." },
  { kind: "Message to everyone", title: "Announce an outage", facts: ["Email is down for the whole company since 10:20.", "Teams chat and phone still work.", "The cause isn't known yet. The team is working on it.", "You will send the next update at 11:00."],
    need: [["What is down", "e-?mail|\\bmail|outlook"], ["Who is affected", "everyone|everybody|anyone|any of us|whole company|the (company|office|organi[sz]ation)\\b|all (users|staff|colleagues|employees|of us|of you)|entire|nobody can|no one can|company-wide"], ["What still works", "teams|phone|chat|call"], ["When the next update comes", "11[:.h]?00|11 ?o|11 ?am|eleven"]],
    avoid: ["asap", "as soon as possible", "exchange", "server"],
    model: "Email has been down for the whole company since 10:20. Teams and the phones still work, so please use those for anything urgent. We're working on it and don't know the cause yet. The next update comes at 11:00, also if there is no news." },
  { kind: "Knowledge base article", title: "Write a short article for the next technician", facts: ["Symptom: the printer shows Offline, but it is on and online.", "Cause: the queue still points to the printer's old address.", "Fix: Printer properties, Ports, add the new address, print a test page.", "Works for all printers on the third floor since the move."],
    need: [["The symptom, as a user would say it", "offline|off-line|won'?t print|doesn'?t print|can'?t print|not print"], ["The cause", "old address|old ip|address|\\bip\\b|port|moved"], ["The steps", "propert|ports?\\b|add|settings|type in|enter"], ["How to check it", "test page|test print|print a test|page comes out|comes out|prints|printed|printing works|print something|print a page"]],
    model: "Printer shows Offline but is switched on. Cause: since the move to the third floor the queue still points to the old address. Steps: 1. Open Printer properties. 2. Go to Ports and add the new address. 3. Print a test page. If the test page comes out, it's solved." },
  { kind: "Mail to a user", title: "Tell a user it takes longer", facts: ["Lisa's laptop screen is broken. The new part is delayed until Thursday.", "She can use a loan laptop from the desk today.", "Her files are in OneDrive, so they are on the loan laptop too.", "You'll call her on Thursday before noon."],
    need: [["What is delayed", "screen|part|repair|display|fix"], ["Until when", "thursday|\\bthu\\b"], ["What she can do now", "loan|lend|borrow|temporary|replacement|spare|other laptop"], ["When she hears from you", "call|ring|phone|contact|noon|12|get back|reach|let you know|mail you|message"]],
    model: "Hi Lisa, the new screen for your laptop is delayed until Thursday. I'm sorry about that. You can pick up a loan laptop at our desk today. Your files are in OneDrive, so you'll find them there too. I'll call you on Thursday before noon." },
  { kind: "Mail to a user", title: "Say no, and offer something better", facts: ["Joris wants administrator rights to install a PDF tool.", "Policy: nobody gets local administrator rights for one program.", "The tool is approved. You can install it remotely today.", "He only has to leave the laptop on at 16:00."],
    need: [["A clear no", "can'?t|cannot|not able|unable|don'?t|won'?t|not possible|isn'?t possible|no "], ["The reason, short", "policy|safe|secur|risk|rule|protect|danger|virus|allowed"], ["What you offer instead", "install|put (it|the \\w+) on|set it up|for you"], ["What he has to do, and when", "16[:.h]?00|4 ?pm|four|sixteen"]],
    model: "Hi Joris, I can't give you administrator rights: it's a rule that protects everyone's laptops. The PDF tool itself is approved, so I'll install it for you today. Please leave your laptop on at 16:00. It's ready to use after that." }
];

/* ---------- windows and phone repairs (stage 3) ---------- */
const deviceCases = [
  { title: "Updates keep failing", who: "Bas, Sales", report: "Windows says my laptop is missing important security updates, and installing them fails every time.", par: 14,
    checks: [ { t: "Read the error in Settings, Windows Update", cost: 2, r: "Error 0x80070070: there is not enough space on the disk." }, { t: "Look at the free space on C:", cost: 1, r: "1.9 GB free of 238 GB." }, { t: "See what takes the space", cost: 3, r: "Settings, Storage: 96 GB in Downloads, mostly old installers and videos." } ],
    fixes: [ { t: "Clean up Downloads with Bas, then run the updates again", cost: 9, ok: true, needs: [2], needMsg: "You cleaned up Downloads without looking at what takes the space. Lucky guess.", r: "104 GB free. All updates install." }, { t: "Reset Windows Update by renaming the SoftwareDistribution folder", cost: 12, r: "The download starts over and fails with the same error." }, { t: "Run the Windows Update troubleshooter and try again", cost: 4, r: "It finds nothing to repair, and the update fails with the same error." } ] },
  { title: "Signed in with a temporary profile", who: "Elif, HR", report: "My desktop is empty and Windows says I'm signed in with a temporary profile.", par: 17,
    checks: [ { t: "Ask whether she saved anything since signing in", cost: 1, r: "No. Good: everything in a temporary profile disappears at sign-out." }, { t: "Event Viewer, Application log", cost: 3, r: "User Profile Service, event 1511: Windows can't find the local profile and logs on with a temporary one." }, { t: "Look in C:\\Users", cost: 2, r: "The folder elif is there, with all her files." } ],
    fixes: [ { t: "Copy her folder, repair the .bak key in the registry (ProfileList), sign in again", cost: 12, ok: true, needs: [2], needMsg: "You changed the registry without checking that her files are safe.", r: "Her own desktop is back, with everything on it." }, { t: "Delete C:\\Users\\elif and let Windows make a new profile at the next sign-in", cost: 5, r: "Stop. All of her local files are in there. You restore the folder from the recycle bin." }, { t: "Let her put her files back on the desktop and go on working in this profile", cost: 5, r: "A temporary profile is thrown away at sign-out. After the next sign-in the files are gone again." } ] },
  { title: "Blue screen since yesterday", who: "Noah, Design", report: "Three blue screens today. It says something about nvlddmkm.", par: 15,
    checks: [ { t: "Look up the name in the blue screen", cost: 2, r: "nvlddmkm.sys is the NVIDIA display driver." }, { t: "Reliability Monitor", cost: 2, r: "Yesterday 16:40: NVIDIA driver updated. First crash 17:05." }, { t: "Run a memory test", cost: 30, r: "No errors after a full pass." } ],
    fixes: [ { t: "Device Manager: roll back the display driver", cost: 8, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed what changed. Look at the history of the PC first next time.", r: "Back on last month's driver. No crash for the rest of the day." }, { t: "Replace the memory", cost: 20, r: "The next blue screen comes within the hour. Same driver name." }, { t: "Remove the NVIDIA driver and let Windows Update pick one", cost: 10, r: "The blue screens come back." } ] },
  { title: "Signing in takes four minutes", who: "Femke, Finance", report: "After I type my password I can get coffee before my desktop appears. My colleague doesn't have this.", par: 13,
    checks: [ { t: "Ask since when", cost: 1, r: "Since the old file server was switched off last week." }, { t: "Look at the mapped drives", cost: 2, r: "P: points to \\\\OLDFILES\\projects. A red cross: not available." }, { t: "Check Startup apps", cost: 2, r: "Only Teams and OneDrive." } ],
    fixes: [ { t: "Point the drive to the new server", cost: 7, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed what Windows waits for. Look at what it connects to at sign-in first next time.", r: "Desktop in 20 seconds. Windows no longer waits for a server that's gone." }, { t: "Give the laptop more memory", cost: 25, r: "Still four minutes." }, { t: "Remove her profile and let Windows build a new one", cost: 15, r: "A quarter of an hour of setting up, and the next sign-in still takes four minutes." } ] },
  { title: "Every site says \"not secure\"", who: "Ravi, Support", report: "All websites give a certificate warning, and I can't sign in to the network share.", par: 9,
    checks: [ { t: "Open the certificate warning", cost: 2, r: "\"This certificate is not valid yet.\" On every site." }, { t: "Look at the clock", cost: 1, r: "The laptop thinks it is 1 January 2019." }, { t: "Try another browser", cost: 2, r: "The same warning." } ],
    fixes: [ { t: "Sync the time, and replace the coin battery on the board", cost: 5, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at the settings of the laptop itself first next time.", r: "All sites open, and the share works too: signing in to the domain allows five minutes of difference." }, { t: "Tell him to click \"continue anyway\" on the sites that he knows", cost: 1, r: "You just taught a user to ignore the warning that protects him." }, { t: "Remove the browser and install the newest version", cost: 10, r: "The new browser gives the same warning." } ] },
  { title: "Nothing prints, for anyone", who: "Reception", report: "Everything we send stays in the queue. The first job says \"Deleting\" since this morning.", par: 12,
    checks: [ { t: "Print a test page from the printer's own menu", cost: 2, r: "Perfect page. The printer is fine." }, { t: "Open the queue", cost: 1, r: "11 jobs. The first is stuck on Deleting." }, { t: "Try to cancel all jobs", cost: 1, r: "They stay." } ],
    fixes: [ { t: "Stop the spooler, empty the PRINTERS folder and start it again", cost: 6, ok: true, needs: [2], needMsg: "Try the normal way first: cancel the jobs. Only when they stay do you stop the spooler.", r: "The queue is empty and new jobs print." }, { t: "Turn the printer off, wait half a minute and turn it on again", cost: 4, r: "It comes back, and still nothing prints." }, { t: "Remove the printer from the PC and add it again with a new driver", cost: 9, r: "Windows can't remove it: a job is still being deleted." } ] },
  { title: "No mail on the iPhone", who: "Yusuf, Logistics", report: "I changed my password yesterday. Since then my iPhone gets no mail. The laptop works.", par: 9,
    checks: [ { t: "Ask which mail app he uses", cost: 1, r: "The Outlook app from the company portal." }, { t: "Open the app together", cost: 2, r: "A small red banner: \"Sign in again\". He had swiped it away." }, { t: "Check whether the account is locked", cost: 2, r: "Not locked. The laptop signs in fine." } ],
    fixes: [ { t: "Sign in again in the Outlook app with the new password", cost: 4, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed the cause. Look at the phone together with him first next time.", r: "Mail comes in. The phone was still using yesterday's password." }, { t: "Restart the phone and wait until the mail syncs", cost: 2, r: "After the restart there is still no mail." }, { t: "Set his password back to the old one on his devices", cost: 3, r: "Refused by the password history, and it's a bad idea anyway." } ] },
  { title: "Company apps vanished from Android", who: "Kim, Service", report: "The apps with the little briefcase are gone. I need the planning app now.", par: 12,
    checks: [ { t: "Open Company Portal on the phone", cost: 2, r: "\"Work profile removed: device not compliant for 30 days.\"" }, { t: "Look at the Android version", cost: 1, r: "Security patch from 14 months ago. An update is waiting." }, { t: "Look for the app in the normal Play Store", cost: 2, r: "It's there, but it refuses a work account outside the work profile." } ],
    fixes: [ { t: "Install the Android update, then set up the work profile again", cost: 9, ok: true, needs: [1], needMsg: "First look at why the phone isn't compliant: the Android version.", r: "The briefcase apps are back, and the phone is compliant." }, { t: "Leave this phone out of the policy until the next update comes out", cost: 2, r: "A phone with 14-month-old security holes would get company data. Security says no." }, { t: "Send the planning to Kim's private mail", cost: 1, r: "Company data in a private mailbox. That's a data leak with good intentions." } ] },
  { title: "Mac won't join the office Wi-Fi", who: "Lena, Marketing", report: "My MacBook says it can't connect to Contoso-Office. At home it works fine.", par: 13,
    checks: [ { t: "Test another laptop at the same desk", cost: 2, r: "Connects at once. The Wi-Fi is fine." }, { t: "Look at the certificate in Keychain Access", cost: 3, r: "The device certificate for the office network expired two days ago." }, { t: "Check when the Mac last talked to the management server", cost: 2, r: "Seven weeks ago. Lena was on leave." } ],
    fixes: [ { t: "Connect through guest Wi-Fi, sync with Company Portal, join again", cost: 7, ok: true, needs: [1], needMsg: "Right fix, but nothing you checked showed why the office network refuses the Mac. Look at what the Mac signs in with first next time.", r: "A new certificate arrives and the Mac joins the office network." }, { t: "Give her the guest password", cost: 1, r: "She's online, but can't print or reach the shares. And the office Wi-Fi still refuses her." }, { t: "Replace the Wi-Fi card, as other laptops do connect here", cost: 40, r: "It works at home, so the card was never the problem." } ] }
];

/* ---------- powershell at work (stage 4). check() returns [solved, message] ---------- */
const psUsers = [["Maria Jansen", "mjansen", "Finance"], ["Pieter de Wit", "pdewit", "Sales"], ["Aisha Khan", "akhan", "HR"], ["Tom Meijer", "tmeijer", "IT"], ["Lotte Visser", "lvisser", "Sales"], ["Sven Bakker", "sbakker", "Finance"], ["Daan Smit", "dsmit", "Sales"], ["Noor Peters", "npeters", "HR"], ["Emre Yilmaz", "eyilmaz", "IT"], ["Julia Mulder", "jmulder", "Finance"], ["Backup service", "svc-backup", "Service"], ["Scanner service", "svc-scan", "Service"]];
const psDir = (over = {}) => psUsers.map(([Name, SamAccountName, Department]) => ({ _t: "user", Name, SamAccountName, Department, Enabled: true, LockedOut: false, days: 1 + Name.length % 6, ...(over[SamAccountName] || {}) }));
const psBase = () => ({ services: [["Spooler", "Print Spooler", "Running"], ["W32Time", "Windows Time", "Running"], ["Dnscache", "DNS Client", "Running"], ["EventLog", "Windows Event Log", "Running"], ["BITS", "Background Intelligent Transfer Service", "Stopped"]].map(([Name, DisplayName, Status]) => ({ _t: "service", Status, Name, DisplayName })), dirs: ["C:\\Program Files", "C:\\Temp", "C:\\Users", "C:\\Windows"] }); // so Get-Service and Get-ChildItem C:\ show something normal in every task
const psOut = (c, f) => c.st.users.filter(f).map(u => u.Name).join(", ");
const psLab = [
  { title: "Monday morning lockouts", brief: "08:55, after a company-wide password change. A line of people at the desk is locked out, and all of them showed their badge. Find every locked account and unlock them all, then type check.",
    state: () => ({ ...psBase(), users: psDir({ mjansen: { LockedOut: true }, lvisser: { LockedOut: true }, dsmit: { LockedOut: true }, npeters: { LockedOut: true } }) }),
    hints: ["Search-ADAccount -LockedOut lists them.", "The pipe | hands the result to the next command.", "Search-ADAccount -LockedOut | Unlock-ADAccount"],
    use: ["Search-ADAccount -LockedOut: finds locked accounts", "Unlock-ADAccount: unlocks the accounts it gets through the |"],
    check: c => { const l = psOut(c, u => u.LockedOut); return l ? [false, "Still locked: " + l + "."] : [true, "Nobody is locked any more. Four people unlocked with one line."]; } },
  { title: "Accounts nobody uses", brief: "The auditor wants every account of a person who hasn't signed in for 90 days disabled. Service accounts (svc-...) must stay on: the backup runs on one. Look before you act, then type check.",
    state: () => ({ ...psBase(), users: psDir({ sbakker: { days: 140 }, akhan: { days: 203 }, jmulder: { days: 97 }, "svc-backup": { days: 400 } }) }),
    hints: ["Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly shows who it is about. Read the list.", "Add -WhatIf to Disable-ADAccount to see what would happen without doing it.", "Search-ADAccount -AccountInactive -TimeSpan 90.00:00:00 -UsersOnly | Where-Object SamAccountName -notlike \"svc-*\" | Disable-ADAccount"],
    use: ["Search-ADAccount -AccountInactive -TimeSpan 30.00:00:00 -UsersOnly: finds accounts nobody used for 30 days", "Where-Object SamAccountName -notlike \"test-*\": leaves out logon names that start with test-", "Disable-ADAccount: switches off the accounts it gets through the |", "-WhatIf: put it behind a command to see what would happen. A target such as CN=Sven Bakker,OU=Finance,DC=contoso,DC=local is the full address of the account in the directory"],
    check: c => { const svc = c.st.users.find(u => u.SamAccountName === "svc-backup"), on = psOut(c, u => u.days > 90 && u.Enabled && u !== svc), wrong = psOut(c, u => u.days <= 90 && !u.Enabled);
      if (!svc.Enabled) return [false, "The backup service account is disabled: tonight's backup would fail. Enable it again: Enable-ADAccount svc-backup"];
      return on ? [false, "Still enabled: " + on + "."] : wrong ? [false, "Disabled, but in use: " + wrong + "."] : [true, "Three unused accounts disabled, and the backup account still runs. That's the check many scripts forget."]; } },
  { title: "The queue that won't empty", brief: "On PRINT01 a broken job blocks all printing. The files are in C:\\Windows\\System32\\spool\\PRINTERS. Clear them and get the Spooler service running again, then type check.",
    state: () => ({ services: [["Spooler", "Print Spooler", "Running"], ["W32Time", "Windows Time", "Running"], ["BITS", "Background Intelligent Transfer Service", "Stopped"], ["Dnscache", "DNS Client", "Running"], ["EventLog", "Windows Event Log", "Running"]].map(([Name, DisplayName, Status]) => ({ _t: "service", Status, Name, DisplayName })), dirs: psBase().dirs,
      files: [["00042.SPL", 8812544], ["00042.SHD", 2048], ["00043.SPL", 151552]].map(([n, Length]) => ({ _t: "file", Length, Name: n, FullName: "C:\\Windows\\System32\\spool\\PRINTERS\\" + n })) }),
    hints: ["The service keeps the files open. Stop-Service -Name Spooler first.", "Remove-Item C:\\Windows\\System32\\spool\\PRINTERS\\*", "Then Start-Service -Name Spooler"],
    use: ["Get-Service: shows the services", "Stop-Service -Name <service>: stops one", "Start-Service -Name <service>: starts one", "Remove-Item <folder>\\*: deletes everything in a folder"],
    locked: c => c.st.services[0].Status === "Running",
    check: c => c.st.files.length ? [false, `${c.st.files.length} file(s) still in the queue.`] : c.st.services[0].Status !== "Running" ? [false, "The queue is empty, but the Spooler isn't running, so nothing prints."] : [true, "The queue is empty and the Spooler runs. Everyone can print."] },
  { title: "Six new colleagues", brief: "Six people start in Sales. Their accounts exist and their logon names are in C:\\Temp\\newhires.csv. Add all six to the group Sales-Users in one go, then type check.",
    state: () => { const n = [["Finn de Jong", "fdejong"], ["Mila Hendriks", "mhendriks"], ["Omar Aziz", "oaziz"], ["Sofie van Dam", "svandam"], ["Luca Rossi", "lrossi"], ["Zoe Willems", "zwillems"]];
      return { ...psBase(), users: [...psDir(), ...n.map(([f, s]) => ({ _t: "user", Name: f, SamAccountName: s, Department: "Sales", Enabled: true, LockedOut: false, days: 0 }))], groups: { "Sales-Users": ["pdewit", "lvisser", "dsmit"], "Finance-Users": ["mjansen"] },
        files: [{ FullName: "C:\\Temp\\newhires.csv", text: ["Name,SamAccountName,Start", ...n.map(x => x.join(",") + ",Monday")].join("\n") }] }; },
    hints: ["Import-Csv C:\\Temp\\newhires.csv shows the columns.", "ForEach-Object { ... } runs a command for each row. $_.SamAccountName is the value in that row.", "Import-Csv C:\\Temp\\newhires.csv | ForEach-Object { Add-ADGroupMember -Identity Sales-Users -Members $_.SamAccountName }"],
    use: ["Import-Csv <file>: reads a list, one row per person", "ForEach-Object { ... }: does what's between the brackets for each row", "$_.Column: the value in that column of this row. Look at the list first: which column is the sign-in name?", "Add-ADGroupMember -Identity <group> -Members <logon name>: puts someone in a group"],
    check: c => { const g = c.st.groups["Sales-Users"], miss = ["fdejong", "mhendriks", "oaziz", "svandam", "lrossi", "zwillems"].filter(s => !g.includes(s)).length; return miss ? [false, `${miss} of the 6 are not in Sales-Users yet.`] : g.length > 9 ? [false, "There are people in Sales-Users who don't belong there."] : [true, "All six are in. The same line works for six hundred."]; } },
  { title: "Who restarted the server?", brief: "FILE01 restarted at 14:02 today, in the middle of the working day. Find out in the System log which account did it, then type: answer <account name>",
    state: () => ({ ...psBase(), events: [["14:06", 6005, "EventLog", "The Event log service was started."], ["14:02", 1074, "User32", "The process shutdown.exe (FILE01) has initiated the restart of computer FILE01 on behalf of user CONTOSO\\tmeijer for the following reason: Other (Unplanned)."], ["14:01", 7036, "Service Control Manager", "The Windows Update service entered the running state."], ["11:15", 7036, "Service Control Manager", "The Print Spooler service entered the running state."], ["03:11", 1074, "User32", "The process TrustedInstaller.exe (FILE01) has initiated the restart of computer FILE01 on behalf of user NT AUTHORITY\\SYSTEM for the following reason: Operating System: Upgrade (Planned)."], ["03:09", 19, "WindowsUpdateClient", "Installation successful: security update."]].map(([Time, Id, ProviderName, Message]) => ({ _t: "event", Time, Id, ProviderName, Message, LogName: "System" })) }),
    hints: ["Get-WinEvent -LogName System shows the log. Look for the event about a restart.", "Event 1074 tells who started a restart: Get-WinEvent -FilterHashtable @{LogName='System'; Id=1074} | Format-List", "Two restarts. The one at 14:02 names CONTOSO\\tmeijer: answer tmeijer"],
    use: ["Get-WinEvent -LogName System: shows the log", "Get-WinEvent -FilterHashtable @{LogName='System'; Id=7036}: shows only events with that number. @{ } holds what you filter on: name = value, with ; between them", "Format-List: put it behind a | to see the whole text", "Event 1074: a restart, and who asked for it"],
    answer: /^(contoso\\)?tmeijer$/i, right: "Right: tmeijer, at 14:02. The restart at 03:11 was a planned update. Ask Tom kindly: it may have been the wrong window.", wrong: "That isn't what the log says about 14:02." },
  { title: "D: is full", brief: "The disk with the shares is full. Everything in D:\\Shares\\Temp may go. All other folders belong to someone. Find what is big, free at least 50 GB, then type check.",
    state: () => ({ ...psBase(), files: [["Temp\\old-vm.vhdx", 88e9], ["Finance\\year-2025.bak", 42e9], ["Design\\campaign.psd", 9e9], ["Temp\\win11.iso", 6e9], ["Temp\\notes.txt", 2048], ["Sales\\offers.xlsx", 4e6]].map(([p, Length]) => ({ _t: "file", Length, Name: p.split("\\")[1], FullName: "D:\\Shares\\" + p })) }),
    hints: ["Get-ChildItem D:\\Shares -Recurse shows every file.", "Get-ChildItem D:\\Shares -Recurse | Sort-Object Length -Descending | Select-Object -First 3 FullName, Length. FullName shows the folder too.", "Remove-Item D:\\Shares\\Temp\\old-vm.vhdx"],
    use: ["Get-ChildItem <folder> -Recurse: shows all files, also in the folders below", "Sort-Object Length -Descending: the biggest first", "Select-Object -First 5 FullName, Length: only the first five, with their folder and size", "Remove-Item <file>: deletes a file"],
    guard: f => !/\\temp\\/i.test(f.FullName),
    check: c => c.st.files.some(f => f.Name === "old-vm.vhdx") ? [false, "Less than 50 GB free. Something big is still in Temp."] : [true, "Plenty of space again, and nobody lost a file. The big Finance backup was tempting, but not yours to delete."] }
];

/* ---------- change board (stage 5) ---------- */
const changeFields = [{ key: "type", label: "Type of change", opts: ["Standard", "Normal", "Emergency"], say: { Standard: "Done often, low risk, known steps. Approved in advance.", Normal: "Judged first. Needs a plan, a test and a way back.", Emergency: "Waiting does more harm than acting now." } }, { key: "v", label: "Your decision", opts: ["Approve", "Send back", "Reject"], say: { Approve: "It can go ahead like this.", "Send back": "Good idea, but the plan misses something.", Reject: "A bad idea, even with a better plan." } }];
const changes = [
  { text: "Replace the toner and drum in the printer on floor 2. We do this every month, the steps are in the knowledge base.", type: "Standard", v: "Approve", why: "Low risk, known steps, done often: a standard change is approved in advance. Don't make the board discuss toner." },
  { text: "Move the mail system to the new server on Saturday 06:00. Tested on a copy. Way back: switch to the old server within 20 minutes. Users are informed.", type: "Normal", v: "Approve", why: "Big, but planned, tested, announced and with a way back. That is what a good request looks like." },
  { text: "Upgrade the firewall on Thursday at 10:00. It should be quick.", type: "Normal", v: "Send back", why: "In working hours, no test and no way back. The change may be fine, the plan isn't. Ask for a time, a test and a rollback." },
  { text: "A flaw in our VPN gateway is being used by attackers right now. The vendor's patch is out. Install it tonight, a snapshot is made first.", type: "Emergency", v: "Approve", why: "Waiting for next week's meeting is the bigger risk. Approve it fast with the emergency group, and write the review afterwards." },
  { text: "Turn off multi-factor sign-in for everyone during the busy month, because it slows people down.", type: "Normal", v: "Reject", why: "It removes the best protection you have for a bit of comfort. Look for less annoying sign-in methods instead." },
  { text: "Install the monthly Windows updates on the test group of 20 laptops, as every month.", type: "Standard", v: "Approve", why: "The same routine every month, on a small group first. Approved in advance." },
  { text: "Delete the old file server. Nobody uses it, I think.", type: "Normal", v: "Send back", why: "\"I think\" isn't a check. Look at who still connects, make a last backup, switch it off for two weeks, then delete." },
  { text: "The web shop is down after last night's update. Go back to yesterday's version now, 5 minutes of work.", type: "Emergency", v: "Approve", why: "Restore service first. A tested way back that takes five minutes is the best emergency change there is." },
  { text: "Give all developers administrator rights on the production database, so they don't have to ask each time.", type: "Normal", v: "Reject", why: "Against least privilege, and nobody can see any more who changed what. Give temporary rights per task." },
  { text: "Create an account for a new colleague from the approved HR form.", type: "Standard", v: "Approve", why: "Happens every week with a fixed form and fixed steps." },
  { text: "Change the network addresses of the whole warehouse next weekend. The plan has steps, a test and a way back. The warehouse hasn't been told: they work on Saturdays.", type: "Normal", v: "Send back", why: "The technical plan is fine, but the people who feel it don't know. Agree on the time with the warehouse first." },
  { text: "Install a free tool from an unknown website on all servers, because a forum recommends it.", type: "Normal", v: "Reject", why: "Unknown software with full rights on every server. If the need is real, look for a supported tool and test it." }
];

const stages = [
  { name: "Basics", blurb: "Learn what's inside the box. Build a PC, know every part, fix dead machines on the bench.",
    cert: "Bench Cert", realCert: "CompTIA A+ (Core 1)",
    real: [{ t: "PC Building Simulator 2", d: "relaxed hardware practice" }, { t: "Professor Messer A+ videos", d: "free course", u: "https://www.professormesser.com" }, { t: "Take apart an old PC", d: "nothing beats real screws" }],
    jobs: [
      { id: "build", kind: "build", title: "Build a workstation", intro: "A customer ordered a new office PC. Fit every part in a working order, then get it to boot." },
      { id: "parts", kind: "quiz", title: "Know your parts", intro: "Eight quick questions about the parts in the lesson. What you miss comes back the next time.", items: partsQuiz, ask: 8 },
      { id: "bench", kind: "trouble", title: "Bench repairs", intro: "Three broken machines on your bench. Investigate before you replace anything. Every minute and every wrong part counts.", cases: benchCases, ask: 3 },
      { id: "interview", kind: "story", chat: "Interviewer", title: "The job interview", intro: "You want to move from the bench to the helpdesk. Seven questions that real interviewers ask. Pick what you would say.", items: interviewQs, ask: 7, end: "Think out loud, use real examples, and show how you treat people." }
    ], exam: exam0 },
  { name: "Helpdesk", blurb: "Tickets, priorities and people. Triage fast, fix what L1 can fix, escalate what it can't.",
    cert: "Service Desk Cert", realCert: "CompTIA A+ (Core 2)",
    real: [{ t: "IT Specialist Simulator", d: "tickets, SLAs, career path", u: "https://store.steampowered.com/app/3266090/" }, { t: "Service Desk Sim", d: "ticket triage under pressure", u: "https://store.steampowered.com/app/4851960" }],
    jobs: [
      { id: "triage", kind: "classify", title: "Triage drill", intro: "Eight tickets just came in. Give each a priority and send it to the right place.", items: triageItems, ask: 8, fields: triageFields, render: "ticket" },
      { id: "phone", kind: "story", chat: "Caller", title: "On the phone", intro: "One caller, five moments. Choose what you say, and see where the conversation goes. Each time one of four callers, picked at random.", stories: calls, end: "Own it, ask one good question at a time, confirm, and say what happens next." },
      { id: "skills", kind: "quiz", title: "Customer skills", intro: "Half of support is how you talk to people. Pick the best response.", items: skillsQuiz, ask: 6 },
      { id: "write", kind: "write", title: "Write it down", intro: "Notes, mails and articles, in your own words. The check looks for the facts someone else needs.", items: writing, ask: 3 },
      { id: "shift", kind: "shift", title: "Live shift", intro: "Your first real shift. Tickets arrive while you work. Every ticket has a clock: the time in which it must be closed (the SLA). Set the priority, investigate, fix or escalate, then write the note." }
    ], exam: exam1 },
  { name: "Desktop support", blurb: "The command line, networks and the directory. The work L1 can't finish lands with you.",
    cert: "Network Cert", realCert: "CompTIA Network+",
    real: [{ t: "OverTheWire Bandit", d: "free Linux command-line wargame", u: "https://overthewire.org/wargames/bandit/" }, { t: "Cisco Packet Tracer", d: "network simulator", u: "https://www.netacad.com/cisco-packet-tracer" }, { t: "Windows Server evaluation", d: "free for 180 days: build your own Active Directory", u: "https://www.microsoft.com/evalcenter/evaluate-windows-server-2025" }, { t: "Microsoft Learn", d: "free courses on Microsoft 365, Entra ID and Intune", u: "https://learn.microsoft.com/training/" }],
    jobs: [
      { id: "wargame", kind: "shell", mode: "linux", title: "Terminal wargame", intro: "Five levels. Each hides a password somewhere in a Linux home folder. Find it and submit it. Levels and passwords change every run.", scen: wargame },
      { id: "netlab", kind: "shell", mode: "win", title: "Network lab", intro: "Three users, three network faults, picked from six. Diagnose them from the Windows command prompt.", scen: netLab, ask: 3 },
      { id: "ad", kind: "ad", title: "Directory admin", intro: "Six requests in the queue for the user directory. Do each one properly. Not every request should be granted." },
      { id: "m365", kind: "m365", title: "Cloud admin", intro: "Microsoft 365, Entra ID and Intune in one screen. Six tickets about licences, lost phones, hacked accounts and devices. One of them you should decline." },
      { id: "devices", kind: "trouble", title: "Windows and phone repairs", intro: "Three devices that start but don't do what they should: Windows, Mac, iPhone or Android. Look before you change anything.", cases: deviceCases, ask: 3 }
    ], exam: exam2 },
  { name: "Junior admin", blurb: "Broken servers, no playbook. Read the logs, find the cause, fix it under time pressure.",
    cert: "Systems Cert", realCert: "CCNA or Microsoft Azure Administrator",
    real: [{ t: "SadServers", d: "fix real broken Linux servers", u: "https://sadservers.com" }, { t: "SysAdmin Odyssey", d: "sysadmin sandbox (upcoming)", u: "https://store.steampowered.com/app/1794240" }, { t: "Grow the home lab", d: "backups, monitoring and scripts" }],
    jobs: [
      { id: "srv-disk", kind: "shell", mode: "srv", pool: ["disk", "oom"], title: "Out of resources", intro: "A server ran out of something and a service died with it. Bring it back and remove the cause. Target time 5 to 6 minutes." },
      { id: "srv-port", kind: "shell", mode: "srv", pool: ["port", "cert"], title: "Site unreachable", intro: "A website is down or scares visitors away with a warning. Find out why and fix it properly. Target time 5 minutes." },
      { id: "srv-perm", kind: "shell", mode: "srv", pool: ["perm", "conf"], title: "Service won't start", intro: "A service fails right after it starts. Read the logs, fix the cause safely. Target time 5 to 6 minutes." },
      { id: "powershell", kind: "shell", mode: "ps", title: "PowerShell at work", intro: "Four jobs, picked from six, that take all morning by hand and one line in PowerShell. Look first, then change.", scen: psLab, ask: 4 }
    ], exam: exam3 },
  { name: "Support lead", blurb: "Now you run the desk: who works on what, what happens when everything breaks, and keeping the company safe.",
    cert: "Service Management Cert", realCert: "ITIL 4 Foundation",
    real: [{ t: "TryHackMe", d: "security basics, hands-on", u: "https://tryhackme.com" }, { t: "ITIL 4 Foundation", d: "service management framework" }, { t: "Coach someone", d: "teaching locks in what you know" }],
    jobs: [
      { id: "dispatch", kind: "dispatch", title: "Dispatch board", intro: "Eight tickets, four technicians. Match skills to priorities, spread the load and give juniors room to grow.", ask: 8 },
      { id: "incident", kind: "story", title: "Major incident", intro: "Something big just broke and you are in charge. Five decisions, from the first alarm to the review.", stories: [incident, incidentRansom, incidentMail] },
      { id: "change", kind: "classify", title: "Change board", intro: "Six change requests. Decide what kind of change it is, and whether it may go ahead.", items: changes, ask: 6, fields: changeFields, noun: "Change request" },
      { id: "phish", kind: "classify", title: "Phishing triage", intro: "Users reported six emails. Decide which are real and which are attacks.", items: phishing, ask: 6, about: "You work at Contoso, contoso.com. The HR portal is hr.contoso.com, and Contoso uses Microsoft 365. Suppliers you know: Northwind (northwind-supplies.com) and Fabrikam (fabrikam.example), who came to repair your storage this week. Yesterday you reported a strange mail to Security.", fields: [{ key: "v", label: "Is it real?", opts: ["Legit", "Phishing"], name: { Legit: "Real", Phishing: "Phishing" }, say: { Legit: "A real message. Let it through.", Phishing: "A fake one, made to steal something." } }], render: "mail" }
    ], exam: exam4 }
];

return { prio, ranks, stages, buildParts, buildAfter, shiftTickets, adSetup, dispatch, wargameWords };
})();
