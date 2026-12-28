// Good answers for the Linux jobs, in the order of linuxjobs.js. Used by test-linux.mjs and by the test player. [command, text] = open the editor and save this text.
// Each level: the last hint has the way. These are full answers, and the last command prints the password.
export const WAY = [["sort badges.log | uniq -u"], ["sort visits.txt | uniq -c | sort -n | tail -n 1"], ["grep token tickets.conf | cut -d= -f2- | base64 -d"], ["cat message.txt | tr 'A-Z' 'a-z' | tr -d '-'"], ["head -n 1 $(find /srv/archive -size +5M)"], ["cat $(find /srv -user kim -type f)"], ["tar -xzf handover.tar.gz", "grep -r Password handover"], ["zcat logs/app.log.2.gz | grep password"], ["chmod u+r vault.txt", "cat vault.txt"], ["chmod u+x unlock.sh", "./unlock.sh"],
  ["strings door.bin | grep code"], ["grep Archive staff.csv | cut -d, -f4"], ["diff settings.old settings.new"], ["env | grep SECRET"], ["chmod 600 keys/store01.key", "ssh -i keys/store01.key backup@store01", "cat password.txt"], ["sudo -u lena cat /home/lena/code.txt"], ["curl localhost:$(ss -tln | grep 127 | awk '{print $2}' | cut -d: -f2)"], ["ps aux | grep password"], ["cat /etc/cron.d/*", "cat /opt/tools/rotate.sh", "tail -n 1 /var/lib/door/history.txt"], ["cd site", "git log -p"]];
export const FIX = [["sudo chmod 750 /opt/backup/run.sh", "sudo -u backup /opt/backup/run.sh"], ["sudo sed -i '/10.0.0.51/d' /etc/hosts"], ["sudo ufw allow 443/tcp", "sudo ufw delete allow 8080/tcp"], ["sudo chmod 700 /home/kim/.ssh", "sudo chmod 600 /home/kim/.ssh/authorized_keys"], ["sudo sed -i 's/7d20-b3e1/7d20-c4f7/' /etc/fstab", "sudo mount -a"], ["sudo systemctl enable --now shopdb", "sudo systemctl enable --now shop", "sudo reboot"],
  ["sudo adduser sam", "sudo usermod -aG sudo sam", "sudo mkdir /home/sam/.ssh", "sudo cp sam.pub /home/sam/.ssh/authorized_keys", "sudo chown -R sam:sam /home/sam/.ssh", "sudo chmod 700 /home/sam/.ssh", "sudo chmod 600 /home/sam/.ssh/authorized_keys"], ["sudo apt update", "sudo apt install -y nginx", 'echo "Welcome to Contoso" | sudo tee /var/www/html/index.html', "sudo ufw allow 22", "sudo ufw allow 80", "sudo ufw enable"], ["sudo groupadd project", "sudo usermod -aG project ada", "sudo usermod -aG project ben", "sudo mkdir /srv/project", "sudo chgrp project /srv/project", "sudo chmod 2770 /srv/project"],
  [["sudo nano /opt/backup.sh", "#!/bin/bash\ntar -czf /backup/site-$(date +%F).tar.gz /srv/site"], "sudo chmod 750 /opt/backup.sh", "sudo /opt/backup.sh", ["sudo crontab -e", "30 2 * * * /opt/backup.sh"]]];
// The Command Prompt job, by title. ADMIN = the button Run as administrator.
const K = "C:\\Users\\kim\\Desktop\\", D = "C:\\Users\\kim\\Documents\\", W = "C:\\Users\\kim\\Downloads\\";
export const PC = {
  "On your own: order in Documents": ["cd Documents", "md 2026", "move 2026*.* 2026", "ren notes.txt todo.txt", "del try.txt"],
  "On your own: files for Ada": ['md "Desktop\\For Ada"', 'copy Downloads\\*.txt "Desktop\\For Ada"', 'dir /b "Desktop\\For Ada" > "Desktop\\For Ada\\names.txt"'],
  "On your own: no network at all": ["ADMIN", "ipconfig /renew", "ping 8.8.8.8"],
  "On your own: one site is gone": ["ADMIN", "ipconfig /flushdns", "ping intranet.contoso.com"],
  "The lost quote": ['findstr /s /m /c:"Harbour Foods" Documents\\*.txt', "copy Documents\\Quotes\\2026\\q-2044.txt Desktop"],
  "Errors in a pile of logs": ["findstr /s ERROR C:\\Kassa\\Logs\\*.log > Desktop\\errors.txt"],
  "The program that hangs": ["tasklist /v", "taskkill /pid 7588 /f"],
  "A drive that's gone": ["net use S: /delete", "net use S: \\\\FS02\\sales /persistent:yes"],
  "An account of somebody who left": ["ADMIN", "net user temp1 /active:no", "net localgroup administrators temp1 /delete"],
  "Windows itself is damaged": ["ADMIN", "DISM /Online /Cleanup-Image /RestoreHealth", "sfc /scannow"],
  "Take everything along": ["robocopy C:\\Users\\kim\\Documents D:\\Backup\\Documents /E"],
  "Your own backup": [["notepad Desktop\\backup.bat", `if not exist D:\\Backup\\Reports md D:\\Backup\\Reports\ncopy ${D}Reports\\*.* D:\\Backup\\Reports`], "Desktop\\backup.bat"],
  "Tidy up Downloads": [["notepad Desktop\\tidy.bat", `@echo off\nif exist ${W}*.pdf (move ${W}*.pdf ${D}PDF) else (echo Nothing to do)`], "Desktop\\tidy.bat"],
  "Which shop had errors?": [["nano errors.sh", '#!/bin/bash\nfor f in /srv/logs/*.log; do\n  n=$(grep -c ERROR "$f")\n  if [ "$n" -gt 0 ]; then\n    echo "$f: $n"\n  fi\ndone'], "chmod +x errors.sh", "./errors.sh"],
  "Accounts from a list": [["sudo nano /opt/newusers.sh", '#!/bin/bash\nwhile read -r name group; do\n  if id "$name" > /dev/null 2>&1; then\n    echo "$name is already there"\n  else\n    useradd -m -s /bin/bash -G "$group" "$name"\n  fi\ndone < "$1"'], "sudo chmod 750 /opt/newusers.sh", "sudo /opt/newusers.sh /home/admin/monday.txt"],
  "The clean-up that stopped": ["sudo sed -i 's/count = 0/count=0/' /opt/cleanup.sh", "sudo sed -i 's/to\"]/to\" ]/' /opt/cleanup.sh", "sudo sed -i 's/mv $f/mv \"$f\"/' /opt/cleanup.sh", "sudo /opt/cleanup.sh"],
  "A batch file that asks for a name": [["notepad Desktop\\newcustomer.bat", '@echo off\nif "%1"=="" (\n  echo Give a name\n  exit /b\n)\nmd C:\\Customers\\%1\\Quotes\nmd C:\\Customers\\%1\\Invoices'], "Desktop\\newcustomer Bakery"]
};
