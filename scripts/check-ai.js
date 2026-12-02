/* Syntax-check every AI module. This is the build step: the game is static files. */
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

function walk(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".js")) out.push(p);
  }
}

const files = [];
walk("mz-ai", files);
files.push("ai-match.html");
let failed = 0;
for (const file of files) {
  if (!file.endsWith(".js")) continue;
  const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (r.status !== 0) {
    failed++;
    process.stderr.write(file + "\n" + (r.stderr || r.stdout));
  }
}
const html = fs.readFileSync("ai-match.html", "utf8");
if (!html.includes("TESTNET") || !html.includes("mz-ai/page.js")) {
  failed++;
  process.stderr.write("ai-match.html is missing the testnet banner or the page script\n");
}
const boot = fs.readFileSync("mz-ai/boot.js", "utf8");
if (!boot.includes("mzai")) {
  failed++;
  process.stderr.write("boot.js lost its flag gate\n");
}
if (failed) process.exit(1);
process.stdout.write("checked " + files.filter(f => f.endsWith(".js")).length + " scripts\n");
