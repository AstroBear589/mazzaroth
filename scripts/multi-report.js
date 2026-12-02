/* Write the multiplayer report. A fail-severity incident exits non-zero.
   The desync sample is the pipeline shape, not a live bug. */
const fs = require("fs");
const path = require("path");
const multi = require("../mz-ai/multi.js");

const outDir = path.join(__dirname, "..", "qa", "multi-reports");
fs.mkdirSync(outDir, { recursive: true });
const report = multi.run();
const file = path.join(outDir, "multi-report.json");
fs.writeFileSync(file, JSON.stringify(report, null, 2));
const n = report.incidents.length;
process.stdout.write(
  "multi report " + file + "\n" +
  "ok " + report.ok + "  incidents " + n + "  sample " + report.pipelineSample.length + "\n" +
  "latency " + report.online.latencyMs + " ms\n"
);
if (!report.ok) process.exit(1);
