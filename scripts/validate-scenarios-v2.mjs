// Validates version 2 scenarios (src/scenarios-v2/<slug>/) and the version 2
// screen strings (src/v2/strings/). Runs under vite-node as part of
// "npm run validate", so a broken file fails the build. The rules live in
// src/engine/v2/validate.ts, where the tests can reach them.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateScenarioV2, validateStringsV2 } from "../src/engine/v2/validate.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const dir = `${root}src/scenarios-v2/`;
const read = path => JSON.parse(readFileSync(path, "utf8"));
const errors = [];
const ids = new Set();
let count = 0;

for (const slug of existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name) : []) {
  try {
    const file = read(`${dir}${slug}/scenario.json`);
    const overlays = {};
    for (const name of readdirSync(`${dir}${slug}`)) {
      if (name !== "scenario.json" && name.endsWith(".json")) overlays[name.replace(/\.json$/, "")] = read(`${dir}${slug}/${name}`);
    }
    if (ids.has(file.id)) errors.push(`${slug}: duplicate id "${file.id}"`);
    ids.add(file.id);
    errors.push(...validateScenarioV2(file, overlays).map(e => `${slug}: ${e}`));
    count++;
  } catch (e) {
    errors.push(`${slug}: ${e.message}`);
  }
}

try {
  errors.push(...validateStringsV2(read(`${root}src/v2/strings/en.json`), read(`${root}src/v2/strings/fr.json`)).map(e => `screen strings: ${e}`));
} catch (e) {
  errors.push(`screen strings: ${e.message}`);
}

if (errors.length) {
  console.error(`Version 2 validation failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`Version 2: ${count} scenario${count === 1 ? "" : "s"} and the screen strings are valid.`);
