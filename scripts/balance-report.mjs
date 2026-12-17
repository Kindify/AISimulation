// Balance report: `npm run balance`.
//
// Reads every src/scenarios/*/scenario.json and src/pacing/events.json and
// runs them through the game engine in src/engine/. It does not re-implement
// any rule. Run with vite-node so the TypeScript engine loads directly.
//
// It only reports. It always exits 0 unless the script itself crashes.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { computeOutcome, totalScore, GRADE_VALUE } from "../src/engine/governance.ts";
import { playPacingPath, PACING_BIASES } from "../src/engine/pacing.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const GRADES = Object.keys(GRADE_VALUE); // A, A-, B, ... F

function product(lists) {
  return lists.reduce((acc, list) => acc.flatMap(prefix => list.map(x => [...prefix, x])), [[]]);
}

function loadScenarios() {
  const dir = `${root}src/scenarios`;
  return readdirSync(dir)
    .filter(name => existsSync(`${dir}/${name}/scenario.json`))
    .sort()
    .map(name => JSON.parse(readFileSync(`${dir}/${name}/scenario.json`, "utf8")));
}

function gradeCounts(counter) {
  return GRADES.filter(g => counter[g]).map(g => `${g} ${counter[g]}`).join(", ");
}

/** Highest total wins; equal totals go to the larger option id (matches balance-check.py). */
function bestOption(results) {
  return results.reduce((best, r) =>
    r.total > best.total || (r.total === best.total && r.id > best.id) ? r : best);
}

function reportScenario(s) {
  const roles = Object.keys(s.options);
  const combos = product(roles.map(r => s.options[r].map(o => o.id)));
  const decide = combo => Object.fromEntries(roles.map((r, i) => [r, combo[i]]));
  const stanceOf = (roleIdx, optId) => s.options[roles[roleIdx]].find(o => o.id === optId).stance;

  const grades = {};
  let none = 0;
  let ties = 0;
  const totals = [];
  for (const combo of combos) {
    const out = computeOutcome(s, decide(combo));
    const syn = out.triggeredInteractions.filter(i => i.type === "synergy").length;
    const con = out.triggeredInteractions.length - syn;
    grades[out.coordinationGrade] = (grades[out.coordinationGrade] || 0) + 1;
    if (out.triggeredInteractions.length === 0) none++;
    if (syn === con && syn > 0) ties++;
    totals.push(totalScore(out.scores));
  }

  // Best reply per role: against each of the 27 combinations of the other
  // roles, which of this role's options gives the highest total score?
  const bestReplies = roles.map((role, i) => {
    const counts = new Map();
    const contexts = combos.filter(c => c[i] === s.options[role][0].id);
    for (const context of contexts) {
      const results = s.options[role].map(o => {
        const combo = [...context];
        combo[i] = o.id;
        return { id: o.id, total: totalScore(computeOutcome(s, decide(combo)).scores) };
      });
      const best = bestOption(results).id;
      counts.set(best, (counts.get(best) || 0) + 1);
    }
    let top = null;
    for (const [id, n] of counts) if (top === null || n > top.n) top = { id, n };
    return `${role} ${top.id} (${stanceOf(i, top.id)}) ${top.n}/${contexts.length}`;
  });

  // Best is the first combination with the highest total, worst the last with the lowest.
  let bestIdx = 0;
  let worstIdx = 0;
  totals.forEach((t, i) => {
    if (t > totals[bestIdx]) bestIdx = i;
    if (t <= totals[worstIdx]) worstIdx = i;
  });
  const describe = idx => {
    const combo = combos[idx];
    return `${combo.map((id, i) => `${id} (${stanceOf(i, id)})`).join(", ")}  total ${totals[idx]}`;
  };

  console.log(`\n== ${s.id}  (${s.meta.collection}, ${combos.length} combinations, ${s.interactions.length} interactions)`);
  console.log(`  grades:          ${gradeCounts(grades)}`);
  console.log(`  no interaction:  ${none}/${combos.length}`);
  console.log(`  ties:            ${ties}  (equal synergies and conflicts, more than zero)`);
  console.log(`  best replies:`);
  for (const line of bestReplies) console.log(`    ${line}`);
  console.log(`  best:   ${describe(bestIdx)}`);
  console.log(`  worst:  ${describe(worstIdx)}`);

  return { grades, none, ties, n: combos.length };
}

console.log("Governance Game balance report");
const all = { grades: {}, none: 0, ties: 0, n: 0 };
for (const s of loadScenarios()) {
  const r = reportScenario(s);
  for (const [g, c] of Object.entries(r.grades)) all.grades[g] = (all.grades[g] || 0) + c;
  all.none += r.none;
  all.ties += r.ties;
  all.n += r.n;
}
console.log(`\nTOTAL  no interaction ${all.none} of ${all.n}; grades ${gradeCounts(all.grades)}; ${all.ties} ties`);

const events = JSON.parse(readFileSync(`${root}src/pacing/events.json`, "utf8"));
const paths = product(events.map(() => PACING_BIASES));
const archetypes = { adaptive: 0, muddling: 0, museum: 0, captured: 0, discredited: 0 };
let early = 0;
for (const path of paths) {
  const r = playPacingPath(events, path);
  archetypes[r.archetype]++;
  if (r.endedEarly) early++;
}
console.log(`\nPacing Problem  ${paths.length} paths (${events.length} events, speed / balanced / rigour)`);
console.log(`  archetypes: ${Object.entries(archetypes).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`  ended early: ${early}`);
