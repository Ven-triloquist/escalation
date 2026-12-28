// Plays the whole game in headless Chrome and fails if any job can't be finished or throws.
//   node tools/playtest/run.mjs [modes, such as monkey,monkey]        (CHROME=<path> to pick a browser)
import { execFile } from "node:child_process";
import { WAY, FIX, PC } from "../linux-answers.mjs";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const here = dirname(fileURLToPath(import.meta.url));
const chrome = [process.env.CHROME, "/usr/bin/google-chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(p => p && existsSync(p));
if (!chrome) throw new Error("No Chrome found. Set CHROME to its path.");

const html = readFileSync(join(here, "../../web/index.html"), "utf8").replace(/<link [^>]*>/g, ""); // no web fonts: offline and faster
const play = async mode => {
  const dir = mkdtempSync(join(tmpdir(), "escalation-play-"));
  cpSync(join(here, "../../web"), dir, { recursive: true });
  cpSync(join(here, "bot.js"), join(dir, "bot.js"));
  writeFileSync(join(dir, "index.html"), html
    .replace('<script src="data.js">', `<script>window.MODE="${mode.replace(/\d$/, "")}";window.PART=${/\d$/.exec(mode) || 0}</script><script>window.LXA=${JSON.stringify({ WAY, FIX, PC }).replace(/</g, "\\u003c")}</script><script src="bot.js"></script><script src="data.js">`));
  const run = promisify(execFile)(chrome, ["--headless=new", ...(mode === "view" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--disable-gpu"]), "--no-sandbox", "--no-first-run", "--allow-file-access-from-files", `--window-size=${mode === "phone" ? "500,880" : "1280,900"}`, `--user-data-dir=${join(dir, "profile")}`,
    "--virtual-time-budget=3000000", "--dump-dom", pathToFileURL(join(dir, "index.html")).href], { encoding: "utf8", maxBuffer: 64e6 });
  // Windows only stops the main process: a page stuck in a loop would keep running for hours
  const stop = setTimeout(() => process.platform === "win32" ? execFile("taskkill", ["/pid", String(run.child.pid), "/T", "/F"]) : run.child.kill(), +process.env.LIMIT || 300000);
  const { stdout: out } = await run.finally(() => clearTimeout(stop));
  const m = out.match(/<pre id="bot">([\s\S]*?)<\/pre>/);
  const text = m ? m[1].replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&") : "The bot never finished.";
  console.log(`== ${mode}\n${text}\n`);
  return /^PASS/.test(text);
};
const ok = await Promise.all((process.argv[2] ? process.argv[2].split(",") : ["home", "phone", "laptop", "career", "again0", "again1", "again2", "again3", "monkey", "account", "reset", "view", "sync", "wait", "web"]).map(play));
process.exit(ok.every(Boolean) ? 0 : 1);
