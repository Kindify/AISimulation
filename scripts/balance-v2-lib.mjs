// Version 2 balance report: the counting and printing. Run by scripts/balance-v2.mjs,
// after the version 1 report in `npm run balance`.
//
// For every scenario in src/scenarios-v2/: every human role, every share choice
// (nothing, or each own item to each other role), every option, both states and
// 200 seeds of computer play, all through the engine in src/engine/v2/. It
// re-implements no rule. It only reports and exits 0 unless the script crashes.
//
// Each target is reported "as played" (states weighted by their chance of being
// drawn), then with both states counted equally, then each state alone. Only
// "as played" decides met or not met (APPROVAL-govsim-v2-step1.md).
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { play, optionUtilities, beliefAfter, shareUtilities } from "../src/engine/v2/engine.ts";
import { softmax } from "../src/engine/v2/rng.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
let SEEDS = 200;
/** Target 2 per role, as approved: 30%, and 25% is acceptable for the journalist. */
const GAP_TARGET = { default: 0.3, journalist: 0.25 };
const pct = (n, d) => (d ? `${(100 * n / d).toFixed(1)}%` : "n/a");
const pad = (s, n) => String(s).padEnd(n);

export function loadScenarios() {
  const dir = `${root}src/scenarios-v2`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(n => existsSync(`${dir}/${n}/scenario.json`)).sort()
    .map(n => JSON.parse(readFileSync(`${dir}/${n}/scenario.json`, "utf8")));
}

/** Every game for one state. Returns raw counters. */
function runState(model, state) {
  const c = {
    games: 0, situations: 0,
    bestOwn: {}, sitByRole: {}, gap: {},            // targets 1 and 2
    shared: 0, sharedChanged: 0,                    // target 3
    better: 0, worse: 0,                            // target 4
    truthGames: 0, truthBetter: 0, truthWorse: 0,   // target 4, games where the human shares evidence about the truth
    noInteraction: 0, fired: {},                    // target 5
    transGames: 0, transBest: 0, transCost: 0,      // target 6
    combos: new Map(),                              // target 7
    choiceFreq: {}, shareFreq: {}, computerSeats: 0, publicLevels: [0, 0, 0, 0, 0], totals: [],
    roleTotals: Object.fromEntries(model.roles.map(r => [r.id, []])),
    roleLevels: Object.fromEntries(model.roles.map(r => [r.id, [0, 0, 0, 0, 0]])),
  };
  for (const role of model.roles) {
    c.sitByRole[role.id] = 0; c.gap[role.id] = 0; c.shareFreq[role.id] = 0;
    for (const o of role.options) { c.bestOwn[o.id] = 0; c.choiceFreq[o.id] = 0; }
  }
  for (const role of model.roles) {
    const others = model.roles.filter(r => r.id !== role.id);
    const shareChoices = [null, ...role.items.flatMap(i => others.map(o => ({ item: i.id, to: o.id })))];
    for (const humanShare of shareChoices) {
      const sharesEvidence = !!humanShare && role.items.find(i => i.id === humanShare.item).versions[state].says !== null;
      for (let seed = 1; seed <= SEEDS; seed++) {
        const results = role.options.map(o => play(model, { state, seed, humanRole: role.id, humanShare, humanChoice: o.id }));
        // One situation: what is best for the institution, what is best for the public.
        const own = results.map(r => r.roles[role.id].total);
        const pub = results.map(r => r.publicTotal);
        const ownBest = Math.max(...own), pubBest = Math.max(...pub);
        const ownSet = own.map((v, i) => (v === ownBest ? i : -1)).filter(i => i >= 0);
        const pubSet = pub.map((v, i) => (v === pubBest ? i : -1)).filter(i => i >= 0);
        c.situations++; c.sitByRole[role.id]++;
        for (const i of ownSet) c.bestOwn[role.options[i].id] += 1 / ownSet.length;
        if (!ownSet.some(i => pubSet.includes(i))) c.gap[role.id]++;

        results.forEach((r, i) => {
          c.games++;
          if (r.shares.length) { c.shared++; if (r.noShare.changed.length) c.sharedChanged++; }
          const diff = r.publicTotal - r.noShare.publicTotal;
          if (diff >= model.clearMargin) c.better++;
          if (diff <= -model.clearMargin) c.worse++;
          if (sharesEvidence) {
            c.truthGames++;
            if (diff >= model.clearMargin) c.truthBetter++;
            if (diff <= -model.clearMargin) c.truthWorse++;
          }
          if (r.interactions.length === 0) c.noInteraction++;
          for (const id of r.interactions) c.fired[id] = (c.fired[id] || 0) + 1;
          c.publicLevels[r.publicLevel]++;
          c.totals.push(r.publicTotal);
          c.roleTotals[role.id].push(r.roles[role.id].total);
          c.roleLevels[role.id][r.roles[role.id].level]++;
          if (role.options[i].transparent) {
            c.transGames++;
            if (pubSet.includes(i)) { c.transBest++; c.transCost += own[i] - ownBest; }
          }
          const key = model.roles.map(x => r.choices[x.id]).join(" + ");
          const e = c.combos.get(key) || { n: 0, total: 0, level: r.noShare.publicLevel };
          e.n++; e.total += r.publicTotal; c.combos.set(key, e);
          for (const x of model.roles) {
            if (x.id === role.id) continue;
            c.computerSeats++;
            c.choiceFreq[r.choices[x.id]]++;
          }
          for (const s of r.shares) if (s.from !== role.id) c.shareFreq[s.from]++;
        });
      }
    }
  }
  return c;
}

/** Weighted mix of two states' counters for one ratio. */
function mix(counters, weights, num, den) {
  let n = 0, d = 0;
  counters.forEach((c, i) => { n += weights[i] * num(c) / den(c) ; d += weights[i]; });
  return n / d;
}

export function reportScenario(file, seeds = 200) {
  SEEDS = seeds;
  const model = file.model;
  const states = model.states.map(s => s.id);
  const counters = states.map(s => runState(model, s));
  const even = states.map(() => 1);
  const prior = model.states.map(s => s.probability);
  const row = (label, num, den, fmt = v => `${(100 * v).toFixed(1)}%`) =>
    `${pad(label, 44)} as played ${pad(fmt(mix(counters, prior, num, den)), 7)} (equal states ${pad(fmt(mix(counters, even, num, den)), 7)} ${states.map((s, i) => `${s} ${fmt(num(counters[i]) / den(counters[i]))}`).join("  ")})`;
  const verdict = ok => (ok ? "MET    " : "NOT MET");
  const played = (num, den) => mix(counters, prior, num, den);

  console.log(`\n== ${file.id}  (version 2: ${model.roles.length} roles, ${model.interactions.length} interactions, ${counters.reduce((a, c) => a + c.games, 0)} games, ${SEEDS} seeds)`);

  // Target 1
  console.log(`\n  Target 1: no option is best for its role's own result in more than 70% of situations`);
  let t1 = true;
  for (const role of model.roles) {
    const parts = role.options.map(o => {
      const v = played(c => c.bestOwn[o.id], c => c.sitByRole[role.id]);
      if (v > 0.7) t1 = false;
      return `${o.id} ${(100 * v).toFixed(1)}% (${states.map((s, i) => `${s.slice(0, 3)} ${pct(counters[i].bestOwn[o.id], counters[i].sitByRole[role.id])}`).join(", ")})`;
    });
    console.log(`    ${pad(role.id, 11)} ${parts.join("  ")}`);
  }
  console.log(`    ${verdict(t1)}`);

  // Target 2
  console.log(`\n  Target 2: best for the public differs from best for the institution in at least 30% of situations (journalist: 25%)`);
  let t2 = true;
  for (const role of model.roles) {
    if (played(c => c.gap[role.id], c => c.sitByRole[role.id]) < (GAP_TARGET[role.id] ?? GAP_TARGET.default)) t2 = false;
    console.log(`    ${row(role.id, c => c.gap[role.id], c => c.sitByRole[role.id])}`);
  }
  console.log(`    ${verdict(t2)}`);

  // Target 3
  const t3 = played(c => c.sharedChanged, c => c.shared);
  console.log(`\n  Target 3: sharing changes another role's choice in at least 25% of games where something is shared`);
  console.log(`    ${row("choice changed, of games with a share", c => c.sharedChanged, c => c.shared)}`);
  console.log(`    ${row("games with at least one share", c => c.shared, c => c.games)}`);
  console.log(`    ${verdict(t3 >= 0.25)}`);

  // Target 4
  const t4a = played(c => c.better, c => c.games), t4b = played(c => c.worse, c => c.games);
  const t4 = t4a >= 0.15 && t4b >= 0.05 && t4a >= 2 * t4b;
  console.log(`\n  Target 4: public outcome clearly better with sharing in at least 15% of games, clearly worse in at least 5%, better at least twice as common  (clearly = ${model.clearMargin} points or more)`);
  console.log(`    ${row("clearly better with sharing", c => c.better, c => c.games)}`);
  console.log(`    ${row("clearly worse with sharing", c => c.worse, c => c.games)}`);
  console.log(`    ${row("better, when the player shares evidence", c => c.truthBetter, c => c.truthGames)}`);
  console.log(`    ${row("worse, when the player shares evidence", c => c.truthWorse, c => c.truthGames)}`);
  console.log(`    ${verdict(t4)}  (better is ${(t4a / t4b).toFixed(1)} times as common as worse)`);

  // Target 5
  const t5 = played(c => c.noInteraction, c => c.games);
  console.log(`\n  Target 5: no interaction fires in at most 20% of games`);
  console.log(`    ${row("games with no interaction", c => c.noInteraction, c => c.games)}`);
  console.log(`    fired, as played: ${model.interactions.map(ix => `${ix.id} ${(100 * played(c => c.fired[ix.id] || 0, c => c.games)).toFixed(0)}%`).join(", ")}`);
  console.log(`    ${verdict(t5 <= 0.2)}`);

  // Target 6
  const t6 = played(c => c.transBest, c => c.transGames);
  const cost = played(c => c.transCost, c => Math.max(1, c.transBest));
  console.log(`\n  Target 6: always picking the most transparent option is best for the public in at most 60% of games, at a visible role cost`);
  console.log(`    ${row("transparent option is the public's best", c => c.transBest, c => c.transGames)}`);
  console.log(`    ${row("role result given up when it is", c => c.transCost, c => Math.max(1, c.transBest), v => v.toFixed(1))}`);
  console.log(`    ${verdict(t6 <= 0.6 && cost <= -1)}`);

  // Target 7
  const last = states.length - 1;
  const top = [...counters[last].combos.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  console.log(`\n  Target 7: when the video is ${states[last]}, a commonly chosen combination leads to a clearly bad public outcome`);
  let t7 = false;
  for (const [key, e] of top) {
    const avg = e.total / e.n;
    const bad = avg < model.levels.public[1];
    if (bad && e.n / counters[last].games >= 0.03) t7 = true;
    console.log(`    ${pad(pct(e.n, counters[last].games), 6)} public ${pad(avg.toFixed(1), 6)} ${bad ? "BAD " : "    "} ${key}`);
  }
  console.log(`    ${verdict(t7)}  (bad = public total below ${model.levels.public[1]}; common = 3% of ${states[last]} games or more)`);

  // Target 8
  console.log(`\n  Target 8: in the human seat, every role reaches its top two result levels in at least 30% of games and its bottom two in at least 20%`);
  console.log(`    as played, worst to best              level 1  level 2  level 3  level 4  level 5   bottom two  top two`);
  let t8 = true;
  const roleGames = role => c => c.roleLevels[role].reduce((a, b) => a + b, 0);
  for (const role of model.roles) {
    const lv = [0, 1, 2, 3, 4].map(l => played(c => c.roleLevels[role.id][l], roleGames(role.id)));
    const low = lv[0] + lv[1], high = lv[3] + lv[4];
    if (high < 0.3 || low < 0.2) t8 = false;
    console.log(`    ${pad(role.id, 37)} ${lv.map(v => pad(pct(v, 1), 8)).join(" ")}  ${pad(pct(low, 1), 11)} ${pct(high, 1)}`);
  }
  console.log(`    ${verdict(t8)}`);

  // Target 9
  console.log(`\n  Target 9: no computer role picks one option more than 70% of the time, in either state`);
  let t9 = true;
  for (const role of model.roles) {
    for (let i = 0; i < states.length; i++) {
      const total = role.options.reduce((a, o) => a + counters[i].choiceFreq[o.id], 0);
      const top = Math.max(...role.options.map(o => counters[i].choiceFreq[o.id] / total));
      if (top > 0.7) t9 = false;
      console.log(`    ${pad(role.id, 11)} ${pad(states[i], 10)} ${role.options.map(o => `${o.id} ${pct(counters[i].choiceFreq[o.id], total)} (written ${Math.round(100 * role.tendencies[states[i]][o.id])}%)`).join("  ")}   shares in ${pct(counters[i].shareFreq[role.id], total)}${top > 0.7 ? "   OVER" : ""}`);
    }
  }
  console.log(`    ${verdict(t9)}`);

  // Context
  const quantiles = list => { const t = [...list].sort((a, b) => a - b); return [0.1, 0.25, 0.5, 0.75, 0.9].map(q => t[Math.floor(q * (t.length - 1))]).join(" / "); };
  console.log(`\n  Public total at the 10th / 25th / 50th / 75th / 90th percentile: ${states.map((s, i) => `${s} ${quantiles(counters[i].totals)}`).join("   ")}`);
  for (const role of model.roles) console.log(`  Own total at the same percentiles, ${pad(role.id, 11)} ${states.map((s, i) => `${s} ${quantiles(counters[i].roleTotals[role.id])}`).join("   ")}   level bounds ${model.levels.role[role.id].join(", ")}`);
  console.log(`  Public result levels (worst to best), bounds ${model.levels.public.join(", ")}: ${states.map((s, i) => `${s} ${counters[i].publicLevels.map(n => pct(n, counters[i].games)).join(" / ")}`).join("   ")}`);
  return { t1, t2, t3: t3 >= 0.25, t4, t5: t5 <= 0.2, t6: t6 <= 0.6 && cost <= -1, t7, t8, t9 };
}

/** With --detail: each computer role's option probabilities at its unshared belief, and its share odds. */
export function detail(file) {
  const model = file.model;
  for (const st of model.states) {
    console.log(`\n  detail, ${st.id}:`);
    for (const role of model.roles) {
      const b = beliefAfter(model, role, st.id, []);
      const u = optionUtilities(model, role, b, []);
      const p = softmax(u, model.temperature.choice);
      console.log(`    ${pad(role.id, 11)} belief ${b.toFixed(3)}  ${role.options.map((o, i) => `${o.id} u=${u[i].toFixed(1)} p=${p[i].toFixed(2)}`).join("  ")}`);
      const su = shareUtilities(model, role, st.id);
      const sp = softmax([0, ...su.map(x => x.utility)], model.temperature.share);
      console.log(`      shares: none ${sp[0].toFixed(2)}  ${su.map((x, i) => `${x.item}>${x.to.slice(0, 3)} ${sp[i + 1].toFixed(2)}`).join(" ")}`);
    }
  }
  console.log(`\n  detail, choice odds by belief (no shares):`);
  for (const role of model.roles) {
    for (const b of [0.17, 0.37, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 0.99]) {
      const p = softmax(optionUtilities(model, role, b, []), model.temperature.choice);
      console.log(`    ${pad(role.id, 11)} ${b.toFixed(2)}  ${role.options.map((o, i) => `${o.id} ${p[i].toFixed(2)}`).join("  ")}`);
    }
  }
}

export function summary(r) {
  const all = Object.keys(r).length, met = Object.values(r).filter(Boolean).length;
  return `${met} of ${all} targets met, as played${met < all ? `: not met ${Object.entries(r).filter(([, v]) => !v).map(([k]) => k.replace("t", "target ")).join(", ")}` : ""}`;
}
