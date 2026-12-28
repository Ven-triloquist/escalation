// if, for, while and friends in the practice Linux, compared with the bash on this computer. And loops that never end must stop.
//   node tools/test-bash.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PC } from "./linux-answers.mjs";
globalThis.window = globalThis; window.GAME = {};
for (const f of ["ps", "guide", "linux", "linuxjobs"]) await import(new URL(`../web/${f}.js`, import.meta.url));
let bad = 0; const no = m => { bad++; console.log("WRONG " + m); };
const files = { "list.txt": "ada sales 41\nben support 29\n\ncas  sales   35\n", "users.csv": "ada,sales\nben,it\n", "a.log": "ok\nerror one\n", "b.log": "ok\n", "with space.log": "error two\nerror three\n", "nums": "3\n10\n7\n", "nonl": "one\ntwo" };
// Each script runs with the arguments "one" "two words". @{ stands for a dollar sign and {. A line of === stands between two scripts.
const SCRIPTS = String.raw`for i in 1 2 3; do echo "n $i"; done
===
for f in *.log; do
  echo "$f"
done
===
for f in *.log
do
  if grep -q error "$f"; then echo "$f: bad"; else echo "$f: fine"; fi
done
===
n=0
while [ $n -lt 4 ]; do
  n=$((n + 1))
  if [ $n -eq 2 ]; then continue; fi
  if [ $n -eq 4 ]; then break; fi
  echo $n
done
echo "end $n"
===
until [ "$x" = aaa ]; do x="a$x"; echo $x; done
===
while read -r name dep age; do
  [ -z "$name" ] && continue
  echo "$name/$dep/$age"
done < list.txt
===
while IFS=, read -r a b; do echo "$b $a"; done < users.csv
===
n=0; cat nums | while read -r x; do n=$((n+x)); done; echo $n
n=0; while read -r x; do n=$((n+x)); done < nums; echo $n
===
while read -r l; do echo "[$l]"; done < nonl
===
if [ $# -ne 2 ]; then echo "usage"; exit 1; fi
echo "$0" | grep -c . ; echo "$1-$2 $#"; for a in "$@"; do echo "<$a>"; done; for a in $@; do echo "<$a>"; done; for a; do echo "($a)"; done
===
if false; then echo a; elif [ -f a.log ]; then echo b; else echo c; fi
if false; then echo a; fi; echo $?
===
for d in one two; do for i in 1 2 3; do [ $i -eq 2 ] && continue 2; echo $d$i; done; done
for d in one two; do for i in 1 2 3; do [ $i -eq 2 ] && break 2; echo $d$i; done; done
===
echo {1..5} {a..c} x{1,2}y {3..1} {01..03} '{1..3}' a{b
===
[[ abc == a* ]] && echo 1; [[ abc == "a*" ]] || echo 2; [[ "a b" == "a b" && 5 -gt 3 ]] && echo 3; [[ abc =~ ^[a-c]+$ ]] && echo 4; [[ ! -f nope ]] && echo 5; [[ x == y || ( 1 -lt 2 && b > a ) ]] && echo 6; [[ 192.168.1.1 =~ ^([0-9]+\.){3}[0-9]+$ ]] && echo 7
x=; if [[ -z $x ]]; then echo empty; fi
===
echo $((2 + 3 * 4)) $(( (2+3)*4 )) $((7/2)) $((-7/2)) $((7%3)) $((2**8)) $((5>3)) $((5>3?10:20)) $((!0)) $((1&&0)) $((3==3))
a=5; ((a++)); echo $a; ((a+=10)); echo $a; echo $((a++)) $a $((++a)); if ((a > 5)); then echo big; fi; ((a==0)) || echo not
===
set -e
echo one
if grep -q nope a.log; then echo x; fi
grep -q nope a.log || echo "none"
! true
false && echo hidden
echo two
false
echo never
===
set -e
for f in a.log nope b.log; do cat "$f"; done
echo never
===
x="report.tar.gz"; echo @{x%.gz} @{x%%.*} @{x#*.} @{x##*.} @{#x} @{y:-none} @{x/tar/zip} @{x//r/R}
f=/srv/a/b.txt; echo "@{f##*/}" "@{f%/*}"
===
# a comment with a ' quote
echo "a # b" # c 'd
echo a \
  b
echo "long
text"
===
if [ -d sub ] && [ -f sub/x ]; then
  echo both
fi
( cd sub; pwd | grep -c sub; X=1 ); echo "X=$X"; ls sub
===
for f in *.log; do echo "$f" $(grep -c error "$f"); done | sort -r > out.txt
cat out.txt; rm out.txt
===
used=$(echo "91%" | tr -d %)
if [ "$used" -ge 90 ]; then echo "full: $used"; elif [ "$used" -ge 70 ]; then echo "busy"; else echo fine; fi
===
i=0; while true; do i=$((i+1)); if [ $i -ge 3 ]; then exit 4; fi; done; echo never
===
for n in ada "ben b" 'cas'; do printf '%-6s|%3d|\n' "$n" 7; done; printf '%s\n' a b c
===
x=$(for i in 3 1 2; do echo $i; done | sort); echo $x; echo "$x"
===
if ! [ -e nope ]; then echo gone; fi; if [ ! -e nope ]; then echo gone; fi
===
cat a.log |
  grep error |
  while read -r a b; do echo "$b"; done
===
X=1 bash -c 'echo $X'; echo "[$X]"; IFS=: read -r a b c < /dev/null; echo $?; echo "a:b:c" > t; IFS=: read -r a b < t; echo "$b"; rm t
===
if true; then
  # nothing but a comment and one command
  :
fi && echo ok; false || { true; } 2>/dev/null; echo
===
for i in 1 2 3; do
  if [ $i = 2 ]
  then
    echo two
  else
    echo other
  fi
done
===
echo "$(echo "a b" ")" 'c')" "$(echo $(echo deep))"
===
x=5; [ $x -gt 3 ] && [ $x -lt 9 ] && echo between; [ "$x" = 5 ] || echo no; test -n "$x" && echo full
===
grep -c error *.log | while IFS=: read -r f n; do if (( n > 0 )); then echo "$f has $n"; fi; done
===
ls *.log | while read -r f; do echo "<$f>"; done; ls | wc -l; echo "$(ls *.csv nums)"; basename /srv/a/b.txt .txt; basename a.log; dirname /srv/a/b.txt; dirname x
===
set -e
while read -r x; do [ $x -gt 5 ] && echo big $x; done < nums; for i in 1 2; do [ $i = 1 ] && echo $i; done; echo still here
===
echo 'cost $5 and $x' | sed 's/$5/five/; s/ and $x/!/; s/!$/?/'; echo 'a^b' | sed 's/a^b/ok/'; echo '2^3' | grep -c '2^3'; echo 'x[^]y' | sed 's/[^x]//g'
===
for f in *.nope; do echo "$f"; done; for f in $(cat nums); do echo -n "$f,"; done; echo; for f in; do echo x; done; echo $?`.replaceAll("@{", "${").split("\n===\n").filter(s => !/\{ true; \}/.test(s));
const dir = mkdtempSync(join(tmpdir(), "escalation-bash-")); mkdirSync(join(dir, "sub")); writeFileSync(join(dir, "sub", "x"), "x\n"); for (const [f, t] of Object.entries(files)) writeFileSync(join(dir, f), t);
SCRIPTS.forEach((s, k) => writeFileSync(join(dir, `.s${k}`), s + "\n"));
const exe = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "/bin/bash", SEP = "=~=~=";
const real = execFileSync(exe, ["-c", `export LC_ALL=C; for k in $(seq 0 ${SCRIPTS.length - 1}); do bash .s$k one "two words" 2>/dev/null; echo "code $?"; echo '${SEP}'; done`], { cwd: dir, encoding: "utf8" }).split(SEP + "\n");
const H = "/home/u/", box = x => LX.open({ user: "u", home: "/home/u", files: { ...Object.fromEntries(Object.entries({ ...files, "sub/x": "x\n", ...x }).map(([f, t]) => [H + f, t])) } }), out = (b, l) => b.run(l).map(x => x.t).join("\n");
SCRIPTS.forEach((s, k) => { const b = box({ [`.s${k}`]: s + "\n" }), t = b.run(`bash .s${k} one "two words" 2>/dev/null; echo "code $?"`).map(x => x.t).join("\n"), n = x => x.replace(/ +$/gm, "").trim(); if (n(t) !== n(real[k])) no(`script ${k}\n${s}\n--- mine\n${t}\n--- real\n${real[k]}`); });
// On one line, at the prompt
for (const [l, want] of [["for i in a b; do echo $i; done", "a\nb"], ["for i in a b; do echo $i; done | tr a-z A-Z > o; cat o", "A\nB"], ["if [ -f a.log ]; then echo yes; fi", "yes"], ["n=1; while [ $n -lt 100 ]; do n=$((n*2)); done; echo $n", "128"], ["for f in *.log; do wc -l < \"$f\"; done", "2\n1\n2"], ["(exit 3); echo $?", "3"], ["echo $(exit 2); whoami", "u"]]) { const g = out(box({}), l).replace(/\n+/g, "\n").trim(); if (g !== want) no(`${l}\n${g}`); }
// What goes wrong gets a clear message, with the line
for (const [s, want] of [["if [ -f x ] then\necho a\nfi", /line 1: .*put a ; or a new line before `then'/], ["for i in 1 2 do\necho $i\ndone", /before `do'/], ["echo a\nif true; then\necho b", /`fi' is missing for the `if' on line 2/], ["for i in 1 2; do\necho $i\nfi", /line 3: .*`fi'/], ["if [ 1 -eq 1]; then echo x; fi", /missing `\]'/], ["if true; then\nfi", /near unexpected token `fi'/], ["case $1 in\na) echo;;\nesac", /no case/], ["hi() { echo x; }\nhi", /no functions/], ["read -p 'Name? ' n", /can't wait for somebody/], ["for ((i=0;i<3;i++)); do echo; done", /\{1\.\.5\}/], ["x = 5", /x: command not found/], ["if [ $q -gt 5 ]; then echo x; fi", /unary operator expected/], ["[ abc -gt 5 ]", /integer expression expected/], ["echo $((08+1))", /value too great/], ["echo $((1/0))", /division by 0/], ["done", /near unexpected token `done'/], ["#!/bin/bahs\necho x", /bad interpreter/]]) {
  const b = box({ s: s + "\n" }); b.meta["/home/u/s"] = { owner: "u", perm: "755" }; const t = out(b, "./s"); if (!want.test(t)) no(`message for:\n${s}\n--- ${t}`); }
// A loop that never ends stops, quickly, and the shell still works afterwards
for (const s of ["while true; do echo hi; done", "x=a; while true; do x=$x$x; done", "while true; do cat big big > b2; mv b2 big; done", "until false; do :; done", "for i in {1..900}; do for j in {1..900}; do :; done; done", "./s; ./s", "while true; do ./s; done", "(while true; do cd /tmp; done)", "x=$(while true; do echo aaaaaaaaaaaaaaaa; done)", "while :; do sudo ls; done", "while true; do grep -E '(a+)+$' big; done"]) {
  const b = box({ s: s + "\n", big: "a".repeat(5000) + "!\n" }); b.meta["/home/u/s"] = { owner: "u", perm: "755" }; const t0 = Date.now(), m = out(b, "./s"), ms = Date.now() - t0; if (ms > 6000) no(`${ms} ms: ${s}`); if (out(b, "pwd; whoami; echo $x").trim() !== "/home/u\nu") no("the shell is different after: " + s + "\n" + out(b, "pwd; whoami; echo $x")); if (!/stopped it|inside each other|No space/.test(m)) no(`no reason given: ${s}\n${m.slice(-200)}`); }
// Whatever stands in a script, the lab doesn't break
{ const W = ["if", "then", "else", "elif", "fi", "for", "in", "do", "done", "while", "until", "read", "break", "continue 2", "exit", "[", "]", "[[", "]]", "((", "))", "$((", "$(", ")", "(", "\"", "'", "`", "{", "}", "{1..3}", "$x", "${x", "${x%.*}", "$@", "\"$@\"", "=~", "==", "&&", "||", ";", "\n", "\n", "\n", "|", "<", ">", "list.txt", "*.log", "echo", "x=1", "x", "1", "-gt", "-f", "!", "#", "\\", "test", "true", "false", "set -e", "./s", "cat", "cd sub", "+", "/", "0", "?", ":", "printf %5d", "IFS=,", "&", "2>&1", "<<"]; let seed = 11; const r = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, seen = new Set(), t0 = Date.now(); let n = 0;
  for (; n < 25000 && Date.now() - t0 < 25000; n++) { let s = ""; for (let k = 2 + r(16); k--;) s += W[r(W.length)] + (r(9) ? " " : ""); const b = box({ s }); b.meta["/home/u/s"] = { owner: "u", perm: "755" }; try { const o = out(b, r(2) ? "./s a b" : s.replace(/\n/g, ";")); if (/undefined|\[object|NaN|\u0006/.test(o)) throw new Error("odd text: " + o.slice(0, 200)); if (b.deep || b.loop || b.inS || b.io || b.sf || b.noE) throw new Error("something stays behind"); } catch (e) { const k = (e.message || String(e)).slice(0, 60); if (!seen.has(k)) { seen.add(k); no(`crash: ${e.stack ? e.stack.split("\n").slice(0, 3).join(" ") : e}\n${s}`); } } }
  for (const s of ["(".repeat(20000), "$(".repeat(7000), "\"$(".repeat(6000), "if ".repeat(6000), "if true; then ".repeat(3000), "[[ " + "( ".repeat(9000), "echo $((" + "(".repeat(9000), "echo $((" + "-".repeat(9000) + "1))", "! ".repeat(9000), "{a,b}".repeat(3000), "echo ${x" + "%".repeat(9000)]) { const b = box({ s }), t = Date.now(); try { out(b, "bash s"); } catch (e) { no("crash: " + e.message + "  " + s.slice(0, 30)); } if (Date.now() - t > 3000) no("slow: " + s.slice(0, 30)); }
  if (!bad) console.log(`${SCRIPTS.length} scripts act like the real bash, ${n} random ones don't break anything`); }
// The three tasks: good ways pass, wrong ones don't, and nothing passes by itself
{ const T = Object.fromEntries(GAME.linux.script.map(f => [f().title, f])), say = (b, l) => { if (!Array.isArray(l)) return out(b, l); b.run(l[0]); b.save(b.edit, l[1]); return ""; }, judge = (t, l) => { const b = LX.open(T[t]()); l.forEach(x => say(b, x)); return T[t]().check(b); }, E = "Which shop had errors?", U = "Accounts from a list", C = "The clean-up that stopped";
  const err = t => [["nano errors.sh", "#!/bin/bash\n" + t], "chmod 755 errors.sh"], usr = (t, run = 1) => [["sudo nano /opt/newusers.sh", "#!/bin/bash\n" + t], "sudo chmod 755 /opt/newusers.sh", ...(run ? ["sudo /opt/newusers.sh monday.txt"] : [])], cl = (t, run = 1) => [["sudo nano /opt/cleanup.sh", "#!/bin/bash\n" + t], ...(run ? ["sudo /opt/cleanup.sh"] : [])];
  for (const t of Object.keys(T)) { if (!judge(t, [])) no(t + ": right by itself"); const m = judge(t, PC[t]); if (m) no(`${t}: the good answer is refused: ${m}`); if (T[t]().hints.length !== 3 || !T[t]().why) no("hints: " + t); PC[t].forEach((x, k) => { if (!judge(t, PC[t].filter((y, i) => i !== k)) && !/errors.sh$/.test(x)) no(`${t}: also right without ${x}`); }); }
  for (const [t, l] of [[E, err("cd /srv/logs\nfor f in *.log\ndo\n  if grep -q ERROR \"$f\"\n  then echo \"$f: $(grep ERROR \"$f\" | wc -l)\"\n  fi\ndone")], [E, err("grep -c ERROR /srv/logs/*.log | grep -v ':0$'")], [E, err("set -e\nfor f in /srv/logs/*.log; do n=0; while read -r a b c; do [[ $b == ERROR || $a == ERROR ]] && n=$((n+1)); done < \"$f\"; if ((n)); then echo \"${f##*/}:$n\"; fi; done")], [E, err("ls /srv/logs/*.log | while read -r f; do n=$(grep -c ERROR \"$f\"); [ $n -eq 0 ] && continue; echo \"$(basename \"$f\"): $n\"; done")],
    [U, usr("while read name group; do\nid $name >/dev/null 2>&1 && continue\nuseradd -m -s /bin/bash $name\nusermod -aG $group $name\ndone < $1")], [U, usr("cat \"$1\" | while read -r n g\ndo\n  if ! grep -q \"^$n:\" /etc/passwd; then useradd -m -G $g -s /bin/bash $n; fi\ndone")], [U, usr("while read -r n g; do if id \"$n\" > /dev/null 2>&1; then echo \"$n exists\" >&2; else useradd -m -s /bin/bash -G \"$g\" \"$n\"; fi; done < \"$1\"")], [U, usr("if [ $# -ne 1 ]; then echo 'usage: newusers.sh list' 1>&2; exit 1; fi\nwhile read -r n g; do if getent passwd $n > /dev/null; then echo there; else adduser --disabled-password --gecos '' $n; adduser $n $g; fi; done < \"$1\"")],
    [C, cl("mkdir -p /var/log/app/old\ncd /var/log/app\nn=0\nfor f in *.log; do mv -- \"$f\" old/; ((n++)); done\necho $n")], [C, cl("to=/var/log/app/old\n[ -d $to ] || mkdir $to\ncount=$(ls /var/log/app/*.log | wc -l)\nmv /var/log/app/*.log $to\necho moved $count")]]) { const m = judge(t, l); if (m) no(`a good way is refused (${t}): ${m}\n${JSON.stringify(l)}`); }
  for (const [t, l] of [[E, err("echo 'breda.log: 2'; echo 'den haag.log: 1'")], [E, err("for f in /srv/logs/*.log; do n=$(grep -c ERROR $f); if [ $n -gt 0 ]; then echo $f: $n; fi; done")], [E, err("for f in /srv/logs/*; do n=$(grep -c ERROR \"$f\"); if [ $n -gt 0 ]; then echo $f: $n; fi; done")], [E, err("for f in /srv/logs/*.log; do echo \"$f: $(grep -c ERROR \"$f\")\"; done")], [E, err("grep -ci error /srv/logs/*.log | grep -v ':0$'")], [E, err("while true; do echo x; done")], [E, err("rm /srv/logs/delft.log")],
    [U, usr("useradd -m -s /bin/bash -G support ben; useradd -m -s /bin/bash -G sales cas")], [U, usr("while read -r n g; do useradd -m -s /bin/bash -G $g $n; done < $1")], [U, usr("while read -r n g; do id $n > /dev/null 2>&1 || useradd -s /bin/bash -G $g $n; done < $1")], [U, usr("while read -r n g; do id $n > /dev/null 2>&1 || useradd -m -s /bin/bash -G $g $n; usermod -aG $g $n; done < $1")], [U, usr("while read -r n g; do id $n > /dev/null 2>&1 || useradd -m -s /bin/bash -G $g $n; done < monday.txt")], [U, usr("while read -r n g; do id $n > /dev/null 2>&1 || useradd -m -s /bin/bash -G $g $n; done < $1", 0)],
    [C, [...PC[C].map(x => x.replace("mv \"$f\"", "cp \"$f\"")), "sudo rm -f /var/log/app/app-monday.log"]], [C, cl("mkdir -p /var/log/app/old; mv /var/log/app/*.log /var/log/app/old; echo moved 3 files")], [C, cl("mkdir -p /var/log/app/old; rm /var/log/app/*.log; echo 4")], [C, cl("n=0; mkdir -p /var/log/app/old; for f in /var/log/app/*; do mv \"$f\" /var/log/app/old; n=$((n+1)); done; echo 4")], [C, PC[C].slice(0, 3)], [C, ["sudo mv /var/log/app/*.log /tmp"]]]) if (!judge(t, l)) no(`a wrong way passes (${t}): ${JSON.stringify(l)}`); }
console.log(bad ? `${bad} problems` : "All Bash checks passed"); process.exitCode = bad ? 1 : 0;
