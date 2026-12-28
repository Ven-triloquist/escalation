// The practice Linux without a browser: every level and server can be solved, isn't solved by itself, and the text tools act like the real ones.
//   node tools/test-linux.mjs        (compares with the bash on this computer: Git Bash on Windows, a real Linux in CI)
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { WAY, FIX } from "./linux-answers.mjs";
globalThis.window = globalThis; window.GAME = {};
for (const f of ["ps", "guide", "linux", "linuxjobs"]) await import(new URL(`../web/${f}.js`, import.meta.url));
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
const say = (b, l) => { if (!Array.isArray(l)) return b.run(l).map(x => x.t).join("\n"); b.run(l[0]); b.save(b.edit, l[1]); return ""; };
const L = GAME.linux, PW = "kettle42";
[...L.next, ...L.last].flat().forEach((f, k) => {
  const sc = f(PW), b = LX.open(sc); let t = ""; for (const l of WAY[k]) t = say(b, l);
  if (!t.includes(PW)) no(`${sc.title}: the way doesn't give the password:\n${t.slice(0, 300)}`);
  if (sc.hints.length !== 2) no("hints: " + sc.title);
  for (const l of ["ls", "ls -la", "cat *", "cat .*", "cat readme"]) if (say(LX.open(sc), l).includes(PW) && k !== 7 && !/ 6:| 11:|12: what changed/.test(sc.title)) no(`${sc.title}: too easy, ${l} already shows it`);
});
[...L.more, ...L.build].forEach((f, k) => {
  const sc = f(), b = LX.open(sc); if (!sc.check(b)) no(sc.title + ": solved without doing anything");
  const out = FIX[k].map(l => say(b, l)); const m = sc.check(b); if (m) no(`${sc.title}: the fix fails: ${m}\n${out.join("\n")}`); if (b.pen) no(`${sc.title}: the good way costs points: ${b.notes}`);
  FIX[k].forEach((x, skip) => { if (/reboot|apt update|600 \/home\/sam/.test(x)) return; /* 644 on the key also works in real life */ const c = LX.open(f()); FIX[k].forEach((l, n) => n !== skip && say(c, l)); if (!sc.check(c)) no(`${sc.title}: also passes without: ${x}`); });
  if (sc.hints.length !== 3 || !sc.why) no("hints or why: " + sc.title);
});
// Other good ways, and what must not pass
const other = (k, l) => { const f = [...L.more, ...L.build][k], b = LX.open(f()); l.forEach(x => say(b, x)); return f().check(b); };
for (const [k, l] of [[0, ["sudo chmod +x /opt/backup/run.sh", "sudo su - backup", "/opt/backup/run.sh", "exit"]], [1, ["sudo sed -i 's/10.0.0.51 db/#10.0.0.51 db/' /etc/hosts"]], [2, ["sudo ufw allow https", "sudo ufw deny 8080"]], [3, ["sudo chmod go-w /home/kim/.ssh /home/kim/.ssh/authorized_keys"]], [5, ["sudo systemctl start shopdb shop", "sudo systemctl enable shopdb shop"]], [6, ["sudo useradd -m -s /bin/bash -G sudo sam", "sudo -u sam mkdir -m 700 /home/sam/.ssh", "cat sam.pub | sudo -u sam tee /home/sam/.ssh/authorized_keys"]], [8, ["sudo -i", "groupadd project", "gpasswd -a ada project", "gpasswd -a ben project", "mkdir -p /srv/project", "chown :project /srv/project", "chmod 770 /srv/project", "chmod g+s /srv/project"]]]) { const m = other(k, l); if (m) no(`a good way is refused (${k}): ${m}`); }
for (const [k, l] of [[2, ["sudo ufw disable"]], [8, ["sudo groupadd project", "sudo usermod -G project ada", "sudo usermod -aG project ben", "sudo mkdir /srv/project", "sudo chgrp project /srv/project", "sudo chmod 2770 /srv/project"]], [6, ["sudo useradd sam"]]]) if (!other(k, l)) no(`a wrong way passes (${k}): ${l}`);
const TARLINE = "tar -czf /backup/site-$(date +%F).tar.gz /srv/site", SCRIPT = t => [["sudo nano /opt/backup.sh", "#!/bin/bash\n" + t], "sudo chmod 750 /opt/backup.sh", "sudo /opt/backup.sh"], CRON = ["sudo crontab -e", "30 2 * * * /opt/backup.sh"], KEY = FIX[6].slice(2), PROJ = FIX[8].slice(0, 3), D88 = "sudo sed -i '/10.0.0.51/d' /etc/hosts";
for (const [k, l] of [
  [9, [...SCRIPT("tar -czf /backup/site-$(date +%F).tar.gz -C /srv/site .\nexit 0"), CRON]], [9, [...SCRIPT("D=`date +%Y%m%d`\ncd /srv && tar czf \"/backup/site_$D.tgz\" site"), CRON]], [9, [...SCRIPT("tar -cf - /srv/site | gzip > /backup/site-$(date +%F).tar.gz"), CRON]],
  [9, [...SCRIPT(TARLINE), "echo '30 2 * * * root /opt/backup.sh' | sudo tee /etc/cron.d/backup"]], [9, [...SCRIPT(TARLINE), "(sudo crontab -l; echo '30 2 * * * /opt/backup.sh') | sudo crontab -"]], [9, [...SCRIPT(TARLINE), ["sudo crontab -e", "30 02 */1 * 0-6 cd /opt && ./backup.sh >> /var/log/b.log 2>&1"]]],
  [8, [...PROJ, "sudo mkdir /srv/project", "sudo chgrp project /srv/project", "sudo chmod g+s /srv/project", "sudo chmod 770 /srv/project"]], [8, ["sudo groupadd -U ada,ben project", "sudo install -d -m 02770 -g project /srv/project"]], [8, ["sudo groupadd project", "sudo gpasswd -M ada,ben project", "sudo mkdir -m 2770 /srv/project", "sudo chown :project /srv/project"]],
  [6, ['sudo adduser --disabled-password --gecos "" sam', "sudo adduser sam sudo", ...KEY]], [6, ["sudo useradd --create-home --shell /bin/bash sam", "echo 'sam ALL=(ALL:ALL) ALL' | sudo tee /etc/sudoers.d/sam", ...KEY.map(x => x.replace(/\/home\/sam/g, "~sam"))]],
  [7, [...FIX[7].slice(0, 3), "sudo ufw allow in 22,80/tcp", "sudo ufw enable"]], [7, [...FIX[7].slice(0, 3), "sudo ufw allow proto tcp to any port 80", "sudo ufw limit ssh", "sudo ufw enable"]], [2, ["sudo ufw allow 443", "sudo ufw status numbered", "sudo ufw delete 3"]], [2, ["sudo ufw allow 443", "sudo systemctl disable --now testpage"]],
  [4, ["sudo sed -i 's/UUID=7d20-b3e1/UUID=\"7d20-c4f7\"/' /etc/fstab", "sudo mount /data"]], [0, [["sudo nano /etc/cron.d/backup", "30 1 * * * backup bash /opt/backup/run.sh"], "sudo -u backup bash /opt/backup/run.sh"]]
]) { const m = other(k, l); if (m) no(`a good way is refused (${k}): ${m}   ${JSON.stringify(l)}`); }
for (const [k, l] of [
  [0, [...FIX[0], "sudo rm /etc/cron.d/backup"]], [0, [FIX[0][0], "sudo -u backup touch /backup/shop-2026-12-05.tar.gz"]], [0, [...FIX[0], "sudo rm -r /srv/shop"]], [1, [D88, "sudo systemctl stop planning"]], [1, [D88, "sudo rm /etc/planning/app.conf"]], [2, ["sudo ufw allow 443", "sudo systemctl stop testpage"]], [4, [FIX[4][0], "sudo mount /dev/sdb1 /mnt"]], [4, ["sudo mount /dev/sdb1 /data"]],
  ...["/usr/sbin/nologin", "/bin/false", "/bin/bahs", "/bin/sh"].map(x => [6, [`sudo useradd -m -s ${x} -G sudo sam`, ...KEY]]), [8, [...FIX[8], "sudo userdel ada"]], [7, [...FIX[7].slice(0, 4), "sudo ufw allow 80/udp", "sudo ufw enable"]],
  [9, [...SCRIPT(TARLINE), ["sudo crontab -e", "30 2 * * * root /opt/backup.sh"]]], [9, [...SCRIPT(TARLINE), "echo '30 2 * * * /opt/backup.sh' | sudo tee /etc/cron.d/backup"]], [9, [...SCRIPT("# date\necho hello"), "sudo tar -czf /backup/site-1.tar.gz /srv/site", CRON]], [9, [...SCRIPT(TARLINE), ["sudo crontab -e", "2 30 * * * /opt/backup.sh"]]], [9, [...SCRIPT(TARLINE), ["sudo crontab -e", "30 2 * * 1 /opt/backup.sh"]]]
]) if (!other(k, l)) no(`a wrong way passes (${k}): ${JSON.stringify(l)}`);
// Looking whether the timer works leaves no trace
{ const f = L.build[3], b = LX.open(f()); FIX[9].forEach(x => say(b, x)); const see = () => say(b, "ls -la /backup; pwd; whoami; sudo ls -la /opt; history"), h = b.hist.length; f().check(b); const x = [b.fs.size, b.user, b.cwd, b.hist.length].join(); f().check(b); if (x !== [b.fs.size, b.user, b.cwd, b.hist.length].join() || b.hist.length !== h || !see().includes("site-2026-12-05")) no("check changes the server"); }
// Files know their age, and exit and su do what they should
for (const [l, want] of [["find /backup -mtime +5 -delete; ls /backup", "shop-2026-11-30.tar.gz"], ["find /backup -name '*.gz' -mtime -7 | wc -l", "2"], ["sudo su nobody-here", "su: user nobody-here does not exist"], ["echo $constructor.", "."], ["ls [", "ls: cannot access '[': No such file or directory"], ["[ -d /srv/shop ] && echo yes", "yes"], ["cp /opt/backup/CHANGES /tmp/c; gzip /tmp/c; zgrep -c Bas /tmp/c.gz", "1"], ["cd /srv && (cd shop; pwd); pwd", "/srv/shop\n/srv"], ["sudo bash -c 'exit 3'; whoami", "admin"]]) { const b = LX.open({ ...L.more[0](), meta: { "/backup": { owner: "admin" } } }), got = say(b, l); if (got !== want) no(`${l}: ${got}`); }
{ const b = LX.open(L.more[0]()); say(b, "cat /etc/shadow-copy"); say(b, "touch /opt/x"); if (!/^sudo touch \/opt\/x$/m.test(say(b, "sudo !!")) || !b.fs.has("/opt/x")) no("sudo !! doesn't repeat"); say(b, "sudo -i"); say(b, "userdel admin"); if (!b.users.admin) no("you can delete yourself"); }
// Anything somebody types gets an answer, never a crash
{ const W = LX.names, A = ["-l", "-r", "-n", "-c", "-d", "-u", "-f", "-name", "-mtime", "'*'", "*", "..", "/", "~", "/etc/hosts", "/srv", "/backup", "x", "''", "'", "\"", "$", "$(", "$(ls)", "`", "(", ")", "[", "]", "!!", "constructor", "__proto__", "root", "admin", "sam", "80/tcp", "777", "+7", "s/a/b/", "{print $1}", "exit", "<", ">", "2>", ">>", "&&", "|"]; let seed = 7; const r = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, S = [...L.more, ...L.build], seen = new Set();
  for (const n of W) for (const x of ["", "sudo "]) for (const y of ["", " -u", " -a", " x"]) { const sc = L.more[0](), t = LX.open(sc).run(x + n + y).map(q => q.t).join("\n"); if (/undefined|\[object|NaN/.test(t)) no(`${x + n + y}: ${t.slice(0, 120)}`); }
  for (let q = 0; q < 6000; q++) { const sc = S[r(S.length)](), b = LX.open(sc), hist = []; for (let i = 0; i < 10; i++) { let l = (r(3) ? "sudo " : "") + W[r(W.length)]; for (let a = r(5); a--;) l += " " + A[r(A.length)]; hist.push(l); try { if (b.run(l).some(x => /undefined|\[object|NaN/.test(x.t) && !/undefined/.test(l))) throw new Error("odd text"); if (b.edit) { try { b.save(b.edit, "30 2 * * * x\n"); } catch (e) { if (!/:/.test(e.message)) throw e; } b.edit = null; } sc.check(b); } catch (e) { const k = e.message === "odd text" ? hist[hist.length - 1] : e.message; if (!seen.has(k)) { seen.add(k); no(`crash: ${k}\n   ${hist.slice(-3).join("\n   ")}`); } } } } }
// The same commands in a real shell. Everything that depends on the computer (dates, sizes, users) stays out.
const files = { "names.txt": "kim\nada\nben\nada\nkim\nzoe\nada\n", "data.csv": "nr,name,city,age\n1,Ada,Delft,41\n2,Ben,Gouda,29\n3,Cas,Delft,35\n10,Dee,Breda,29\n", "log/app.log": "10:00 INFO start\n10:01 ERROR disk full on sda1\n10:02 info retry (3)\n10:03 ERROR disk full on sdb1\n10:04 WARN a+b=c\n", "log/old/x.log": "nothing\n", "a b.txt": "one two\nthree  four\n", "nums": "10\n9\n2\n33\n2\n", "b1": "a\nb\nc\nd\n", "b2": "a\nx\nc\nd\ne\n", "one": "x\n" };
const CMDS = `sort names.txt | uniq -c | sort -rn
sort names.txt | uniq -d
sort names.txt | uniq -u
sort -u names.txt
sort nums
sort -n nums
sort -nr nums
sort -nu nums
sort -t, -k4 -n data.csv
sort -r names.txt | head -n 2
cut -d, -f2 data.csv
cut -d, -f2,4 data.csv
cut -d, -f2- data.csv
cut -d, -f-2 data.csv
cut -c1-3 names.txt
grep Delft data.csv
grep -v Delft data.csv
grep -c ERROR log/app.log
grep -i info log/app.log
grep -n disk log/app.log
grep -o 'sd[a-z][0-9]' log/app.log
grep -E 'ERROR|WARN' log/app.log
grep 'ERROR\\|WARN' log/app.log
grep 'a+b' log/app.log
grep -E 'a\\+b' log/app.log
grep '(3)' log/app.log
grep -w Ada data.csv
grep '^2' data.csv
grep '9$' data.csv
grep -rl ERROR log
grep -A1 WARN log/app.log
grep -B1 -A1 '10:01' log/app.log
grep -F 'a+b=c' log/app.log
grep nothing-here names.txt || echo no
head -n 2 names.txt
head -n -2 names.txt
head -3 names.txt
tail -n 2 names.txt
tail -n +5 names.txt
wc -l < names.txt
wc -l names.txt
tr a-z A-Z < names.txt
tr -d 'aeiou' < names.txt
echo 'aa  bb' | tr -s ' '
echo a,b,c | tr ',' '\\n'
tr -cd '0-9' < data.csv
sed 's/ERROR/BAD/' log/app.log
sed 's/a/A/g' names.txt
sed -n '2,3p' data.csv
sed -n '$p' data.csv
sed '1d' data.csv
sed '/Delft/d' data.csv
sed -E 's/([0-9]+),([A-Za-z]+)/\\2 \\1/' data.csv
sed 's/\\(.*\\),\\(.*\\)/\\2-\\1/' data.csv
sed 's|/|-|g' names.txt
sed 's/Delft/[&]/' data.csv
sed -e 's/1/one/;s/2/two/' nums
awk '{print $2}' log/app.log
awk -F, '{print $2, $4}' data.csv
awk -F, '$4 > 30 {print $2}' data.csv
awk -F, '$3 == "Delft" {print $1 "-" $2}' data.csv
awk '/ERROR/ {print $NF}' log/app.log
awk 'NR==2' data.csv
awk -F, 'NR>1 {print NR, NF}' data.csv
awk '{print $1,$2}' 'a b.txt'
echo hello | base64
echo aGVsbG8K | base64 -d
echo "$(echo in)side"
echo 'single $HOME' "a  b"
echo a*b1x
echo b?
echo *.txt
echo log/*
X=5; echo "n=$X"
false || echo no
true && echo yes
false && echo hidden; echo shown
ls nope 2>/dev/null || echo missing
echo one > t1; echo two >> t1; cat t1
cat names.txt | grep ada | wc -l
cat 'a b.txt'
cat a\\ b.txt
diff b1 b2
diff b1 b1 && echo same
find log -name '*.log' | sort
find . -name 'b?' | sort
find . -type d | sort
rev names.txt
tac names.txt
X=7 && echo $X; Y=$X$X; echo $Y
cd log && ls *.log; pwd | grep -c log
echo a#b # not this
echo "a;b" 'c&&d' e\;f
cat names.txt 2>&1 | wc -l
ls nope > all 2>&1; wc -l < all
printf 'a\\nb\\n' | cat -n
echo -n x; echo y
echo -e 'a\\tb'
seq 3 2>/dev/null >/dev/null; echo done
cat one one | uniq -c
paste one one 2>/dev/null | wc -c | grep -c .
xargs echo < names.txt
echo names.txt | xargs wc -l
mkdir -p q/r && ls q
cp one q/r/two && cat q/r/two
mv q/r/two q/r/three && ls q/r
rm q/r/three; ls q/r
rm q 2>/dev/null || echo folder
tar -czf l.tgz log && tar -tzf l.tgz | sort
mkdir out && tar -xzf l.tgz -C out && cat out/log/old/x.log
gzip -c one > /dev/null 2>&1; echo ok`.split("\n");
const dir = mkdtempSync(join(tmpdir(), "escalation-sh-")); for (const [f, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); }
const sh = process.platform === "win32" ? ["C:/Program Files/Git/bin/bash.exe", "C:/Program Files/Git/usr/bin/bash.exe"] : ["/bin/bash"], SEP = "=~=~=";
let real = null; for (const s of sh) try { real = execFileSync(s, ["-c", "export LC_ALL=C; " + CMDS.map(c => `(${c}\n) 2>/dev/null; echo '${SEP}'`).join("\n")], { cwd: dir, encoding: "utf8" }).split(SEP + "\n"); break; } catch (e) { real = null; }
if (!real) no("no bash to compare with"); else {
  const b = LX.open({ user: "u", home: "/home/u", files: Object.fromEntries(Object.entries(files).map(([f, t]) => ["/home/u/" + f, t])) }), norm = t => t.replace(/\t/g, " ").replace(/\s+$/gm, "").replace(/^[ \t]+(?=\d+ )/gm, "").replace(/ +/g, " ").trim(); let n = 0;
  CMDS.forEach((c, k) => { if (/^(seq|paste|gzip -c|rev)/.test(c)) return; n++; b.cwd = b.home; const mine = norm(b.run(c).filter(x => !x.c).map(x => x.t).join("\n").replace(/  /g, / ls /.test(c) ? "\n" : "  ")), r = norm(real[k]); if (mine !== r) no(`not like the real shell: ${c}\n--- mine\n${mine}\n--- real\n${r}`); });
  if (!bad) console.log(`${n} commands act like the real shell`);
}
// A pattern that would run forever stops quickly
const t = Date.now(), b = LX.open({ user: "u", home: "/home/u", files: { "/home/u/x": "a".repeat(60) + "!\n" } }); say(b, "grep -E '(a+)+$' x"); say(b, "sed -E 's/(a|a)*b/x/' x"); if (Date.now() - t > 3000) no("a pattern runs too long");
for (const l of ["(", ")", "'", "\"", "|", "ls |", "> ", "ls >", "$(", "`ls`", "cat <<x", "a=1 b", "echo ${", "sed", "awk", "tar", "find -exec", "chmod x y", "sudo", "sudo -u", "ssh", "kill x", "uniq -z", "cut -f", "constructor", "__proto__", "toString", "curl", "ping", "crontab", "systemctl", "head -n x one", "sort -k", "; ;", "&& ls"]) try { say(LX.open({ user: "u", home: "/home/u", sudo: { u: "ALL" } }), l); } catch (e) { no(`the lab itself breaks on: ${l}  ${e.message}`); }
for (const [k, l, re] of [[4, ["sudo sed -i 's/UUID=7d20-b3e1/UUID=7d20-c4f7/; /data/s/defaults/defaults,noauto/' /etc/fstab", "sudo mount /data"], /noauto|restart/], [1, ["sudo sed -i 's/db.contoso.local/10.0.0.88/' /etc/planning/app.conf", "sudo systemctl restart planning"], /name/], [9, [...SCRIPT(TARLINE), ["sudo crontab -e", "30 2 * * * " + TARLINE.replace("%F", "\\%F")]], /doesn't start your script/]]) { const m = other(k, l); if (!re.test(m)) no(`the wrong reason (${k}): ${m}`); }
{ const b = LX.open(L.build[1]()); for (const [c, w] of [["echo $PWD", "/home/admin"], ["echo err >&2 | wc -l", "err\n0"], ["let n=2+3; echo $n", "5"], ["expr 4 \\* 2", "8"], ["shift", "shift: that's a real command, but this lab doesn't know it. There's another way."]]) if (say(b, c).trim() !== w) no(`${c} says ${say(b, c)}`); }
console.log(bad ? `${bad} problems` : "All Linux checks passed"); process.exitCode = bad ? 1 : 0;
