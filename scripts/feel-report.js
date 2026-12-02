/* Write the feel report. Exits 0 when the file is written.
   A fail row means the game does not match a sourced target. That is the report.
   This script does not change tuning. */
const fs = require("fs");
const path = require("path");
const feel = require("../mz-ai/feel.js");

const outDir = path.join(__dirname, "..", "qa", "feel-reports");
fs.mkdirSync(outDir, { recursive: true });
const report = feel.run();
const file = path.join(outDir, "feel-report.json");
fs.writeFileSync(file, JSON.stringify(report, null, 2));
const s = report.summary;
process.stdout.write(
  "feel report " + file + "\n" +
  "pass " + s.pass + "  fail " + s.fail + "  needs-target " + s.needsTarget + "  not-in-build " + s.notInBuild + "\n" +
  "heap " + report.performance.heapStatus + "  peak frame " + report.performance.peakMs + " ms\n"
);
