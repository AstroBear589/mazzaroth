/* Write the default 10-client load report. A relay drop or desync exits non-zero.
   MZ_LOAD_EXTENDED=1 adds the 25, 50, and 100 rungs. Passing the ledger cap is a finding, not a failed run. */
const fs = require("fs");
const path = require("path");
const load = require("../mz-ai/load.js");

const outDir = path.join(__dirname, "..", "qa", "load-reports");
fs.mkdirSync(outDir, { recursive: true });
const report = load.run();
const file = path.join(outDir, "load-report.json");
fs.writeFileSync(file, JSON.stringify(report, null, 2));
const line = report.rows.map(function (row) {
  return row.players + " tick " + row.tickMs + " ms " + (row.sameChannel ? "one-channel" : row.shardsNeeded + "-shards");
}).join(" | ");
process.stdout.write(
  "load report " + file + "\n" +
  line + "\n" +
  "relay max " + report.relay.maxSmooth + "  session max " + report.gameSession.maxSmooth + "\n"
);
if (!report.ok) process.exit(1);
