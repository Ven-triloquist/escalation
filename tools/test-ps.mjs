// Checks the practice PowerShell (web/ps.js) against answers from the real Windows PowerShell 5.1.
//   node tools/test-ps.mjs             compares with the stored answers (also in CI)
//   node tools/test-ps.mjs --record    on Windows: asks the real PowerShell again and stores its answers
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
globalThis.window = globalThis;
await import(new URL("../web/ps.js", import.meta.url));
const file = fileURLToPath(new URL("./ps-cases.txt", import.meta.url)), store = fileURLToPath(new URL("./ps-answers.json", import.meta.url));
const cases = readFileSync(file, "utf8").replace(/\r/g, "").split(/^---$/m).map(s => s.trim()).filter(Boolean);

if (process.argv.includes("--record")) {
  const d = mkdtempSync(join(tmpdir(), "ps-")), run = join(d, "run.ps1"), inp = join(d, "in.json"), out = join(d, "out.json");
  // $T in a case is an empty folder of its own. The text is replaced, so it can never be an empty variable.
  const lab = `C:\\Users\\Public\\ps-lab-${process.pid}`; cases.forEach((c, i) => c.includes("$T") && mkdirSync(`${lab}\\${i}`, { recursive: true }));
  writeFileSync(inp, JSON.stringify(cases.map((c, i) => c.replaceAll("$T", `${lab}\\${i}`))));
  writeFileSync(run, `param($In, $Out)
[Threading.Thread]::CurrentThread.CurrentCulture = 'en-US'; [Threading.Thread]::CurrentThread.CurrentUICulture = 'en-US'
$cases = Get-Content $In -Raw -Encoding UTF8 | ConvertFrom-Json
$all = foreach ($c in $cases) { # a fresh PowerShell for each one: only an uncaught throw may end it
  $ps = [powershell]::Create(); $res = New-Object 'System.Management.Automation.PSDataCollection[psobject]'
  [void]$ps.AddScript("[Threading.Thread]::CurrentThread.CurrentCulture = 'en-US'; & {" + [char]10 + $c + [char]10 + '} 2>&1 3>&1 6>&1 | ForEach-Object { if ($_ -is [Management.Automation.ErrorRecord]) { "ERROR" } elseif ($null -eq $_) { "" } else { "$_" } }')
  $o = @(try { $ps.Invoke($null, $res); $res } catch { $res; 'STOPPED' }); $ps.Dispose()
  ,@($o | ForEach-Object { "$_" })
}
[IO.File]::WriteAllText($Out, (ConvertTo-Json @($all) -Depth 5), (New-Object Text.UTF8Encoding $false))`);
  execFileSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", run, "-In", inp, "-Out", out], { stdio: "inherit" }); rmSync(lab, { recursive: true, force: true });
  const a = JSON.parse(readFileSync(out, "utf8").replace(/^\uFEFF/, "")).map(x => (x && x.value !== undefined ? x.value : x) ?? []).map(x => (Array.isArray(x) ? x : [x]).map(String));
  if (a.length !== cases.length) throw new Error(`asked ${cases.length}, got ${a.length}`);
  writeFileSync(store, JSON.stringify(cases.map((c, i) => [c, a[i].join("\n").replace(/\r/g, "")]), null, 1) + "\n");
}
const known = new Map(JSON.parse(readFileSync(store, "utf8"))); let bad = 0;
for (const c of cases) {
  const want = known.get(c); if (want === undefined) { console.log("No stored answer, run --record:\n" + c); bad++; continue; }
  const sc = PSH.session(), lines = []; // same rules as the recorder: errors become the word ERROR, a script that stops ends in STOPPED
  let r; try { r = PSH.run(`& {\n${c.replaceAll("$T", "C:\\Lab")}\n}`, { dirs: ["C:\\Lab"] }, sc); } catch (e) { r = { crash: e.stack }; }
  if (r.crash) { bad++; console.log(`CRASH\n${c}\n${r.crash}\n`); continue; }
  for (const x of r.items) lines.push(x);
  if (r.stopped) lines[lines.length - 1] = "STOPPED";
  const got = lines.map(l => l.replace(/^WARNING: /, "")).join("\n"); if (got !== want) { bad++; console.log(`DIFFERENT\n${c}\n  real: ${JSON.stringify(want)}\n  ours: ${JSON.stringify(got)}\n`); }
}
console.log(`${cases.length - bad} of ${cases.length} scripts behave like the real PowerShell`);
process.exit(bad ? 1 : 0);
