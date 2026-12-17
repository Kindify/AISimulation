// Version 2 balance report: `npm run balance` runs this after the version 1 report.
// Add `-- --detail` to also print each computer role's odds and share odds.
import { loadScenarios, reportScenario, detail, summary } from "./balance-v2-lib.mjs";

console.log("\n\nGovernance Game version 2 balance report");
for (const file of loadScenarios()) {
  const result = reportScenario(file);
  if (process.argv.includes("--detail")) detail(file);
  console.log(`\n  ${summary(result)}`);
}
