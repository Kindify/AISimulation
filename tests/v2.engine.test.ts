/**
 * Version 2 engine: same input gives the same game, a seat's view leaks nothing,
 * the "if nobody had shared" replay is the same game minus the sharing, and the
 * validator catches each kind of broken file.
 * The 20-game snapshot comes in step 2, once the numbers are approved.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { play, decideShares, viewFor, localize, accountAfter, validateScenarioV2, validateStringsV2 } from "../src/engine/v2";
import type { GameInput, ScenarioFile, ScenarioText } from "../src/engine/v2";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const file: ScenarioFile = read("../src/scenarios-v2/synthetic-candidate/scenario.json");
const fr: ScenarioText = read("../src/scenarios-v2/synthetic-candidate/fr.json");
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const base: GameInput = { state: "synthetic", seed: 4, humanRole: "ailab", humanShare: { item: "lab_signature", to: "regulator" }, humanChoice: "lab_private" };

describe("v2 engine", () => {
  it("gives the same game for the same input, and other games for other seeds", () => {
    expect(play(file.model, base)).toEqual(play(file.model, clone(base)));
    const games = new Set(Array.from({ length: 40 }, (_, seed) => JSON.stringify(play(file.model, { ...base, seed }).choices)));
    expect(games.size).toBeGreaterThan(1);
  });

  it("plays the human's share and choice as given", () => {
    const r = play(file.model, base);
    expect(r.shares).toContainEqual({ from: "ailab", item: "lab_signature", to: "regulator" });
    expect(r.choices.ailab).toBe("lab_private");
    expect(r.beliefs.regulator.after).toBeGreaterThan(r.beliefs.regulator.before);
  });

  it("replays the game with nobody sharing: same seed, same human choice, no shares", () => {
    for (let seed = 0; seed < 30; seed++) {
      for (const state of ["synthetic", "authentic"]) {
        const r = play(file.model, { ...base, state, seed });
        const quiet = play(file.model, { ...base, state, seed, humanShare: null });
        expect(r.noShare.choices[r.humanRole]).toBe(r.choices[r.humanRole]);
        expect(r.noShare.changed).toEqual(file.model.roles.map(x => x.id).filter(id => r.noShare.choices[id] !== r.choices[id]));
        // Sharing nothing as the human, the replay still removes what the computers shared.
        expect(quiet.noShare.choices).toEqual(r.noShare.choices);
      }
    }
  });

  it("counts predictions", () => {
    const r = play(file.model, { ...base, predictions: { regulator: "reg_wait", platform: null } });
    expect(r.predictionsMade).toBe(1);
    expect(r.predictionsRight).toBe(r.choices.regulator === "reg_wait" ? 1 : 0);
  });

  it("tells the same account in French, piece for piece", () => {
    const r = play(file.model, base);
    expect(accountAfter(localize(file, fr), r)).toHaveLength(accountAfter(file, r).length);
  });
});

describe("v2 seat view", () => {
  it("holds no state id, no numbers, and no other role's unshared items", () => {
    for (const state of ["synthetic", "authentic"]) {
      for (const role of file.model.roles) {
        const setup = { state, seed: 9, humanRole: role.id, humanShare: null };
        const other = state === "synthetic" ? "authentic" : "synthetic";
        const sentToMe = decideShares(file.model, setup).filter(s => s.to === role.id).map(s => s.item);
        for (const stage of ["intel", "shared"] as const) {
          const text = JSON.stringify(viewFor(file, setup, role.id, stage));
          expect(text).not.toMatch(/synthetic"|authentic"|"says"|"belief"|"tendencies"|"results"/);
          expect(text).not.toContain(JSON.stringify(file.text.truth[state]));
          for (const r of file.model.roles) {
            for (const item of r.items) {
              const here = file.text.items[item.id][state].text, there = file.text.items[item.id][other].text;
              const told = file.text.told[item.id][state], toldThere = file.text.told[item.id][other];
              if (r.id === role.id) expect(text).toContain(JSON.stringify(here).slice(1, -1));
              else expect(text).not.toContain(JSON.stringify(here).slice(1, -1));
              if (here !== there) expect(text).not.toContain(JSON.stringify(there).slice(1, -1));
              if (told !== toldThere) expect(text).not.toContain(JSON.stringify(toldThere).slice(1, -1));
              const mayRead = stage === "shared" && sentToMe.includes(item.id);
              if (!mayRead) expect(text).not.toContain(JSON.stringify(told).slice(1, -1));
            }
          }
        }
      }
    }
  });

  it("shows what was shared with the seat, once sharing is done", () => {
    const setup = { state: "synthetic", seed: 4, humanRole: "ailab", humanShare: { item: "lab_signature", to: "regulator" } };
    expect(viewFor(file, setup, "regulator", "intel").received).toEqual([]);
    expect(viewFor(file, setup, "regulator", "shared").received.map(r => r.text)).toContain(file.text.told.lab_signature.synthetic);
    expect(viewFor(file, setup, "ailab", "shared").sent).toEqual({ item: "lab_signature", to: "regulator" });
  });
});

describe("v2 validator", () => {
  const broken = (change: (f: ScenarioFile, t: ScenarioText) => void): string[] => {
    const f = clone(file), t = clone(fr);
    change(f, t);
    return validateScenarioV2(f, { fr: t });
  };

  it("passes the scenario as written", () => {
    expect(validateScenarioV2(file, { fr })).toEqual([]);
    expect(validateStringsV2(read("../src/v2/strings/en.json"), read("../src/v2/strings/fr.json"))).toEqual([]);
  });

  it.each<[string, (f: ScenarioFile, t: ScenarioText) => void, RegExp]>([
    ["an item with one version", f => { delete f.model.roles[0].items[0].versions.authentic; }, /no version for state "authentic"/],
    ["an option with no result for a state", f => { delete f.model.roles[1].options[0].results.synthetic; }, /no results for state "synthetic"/],
    ["an option with no public result", f => { delete (f.model.roles[1].options[0].results.synthetic as { public?: unknown }).public; }, /needs both a role result and a public result/],
    ["a string with no French twin", (_f, t) => { delete (t.options.reg_wait as { label?: string }).label; }, /no fr twin for "options.reg_wait.label"/],
    ["an em dash in English", f => { f.text.briefing += " \u2014 more"; }, /"briefing" contains an em dash/],
    ["an em dash in French", (_f, t) => { t.stakes += " \u2014 encore"; }, /fr: "stakes" contains an em dash/],
    ["French without the space before a colon", (_f, t) => { t.stakes = "Attention: ceci"; }, /needs a space before/],
    ["a belief outside 0 to 1", f => { f.model.roles[0].belief.synthetic = 1.2; }, /belief for state "synthetic" must be between 0 and 1/],
    ["a belief that does not follow from the items", f => { f.model.roles[0].belief.synthetic = 0.5; }, /does not match its items/],
    ["three states", f => { f.model.states.push({ id: "unknown", probability: 0 }); }, /exactly 2 states/],
    ["tendencies that do not sum to 1", f => { f.model.roles[2].tendencies.synthetic[f.model.roles[2].options[0].id] += 0.2; }, /chances that sum to 1/],
    ["an interaction naming an unknown option", f => { f.model.interactions[0].pair[0] = "nope"; }, /pair must be 2 known option ids/],
    ["too few needs-both interactions", f => { f.model.interactions.forEach(ix => { ix.kind = "clash"; }); }, /at least half the interactions/],
    ["a missing French file", () => {}, /no French translation/],
  ])("catches %s", (name, change, message) => {
    const errors = name === "a missing French file" ? validateScenarioV2(clone(file), {}) : broken(change);
    expect(errors.join("\n")).toMatch(message);
  });

  it("catches screen strings that differ between the languages", () => {
    expect(validateStringsV2({ a: "Shared with {role}" }, { a: "Partagé" }).join()).toMatch(/placeholders/);
    expect(validateStringsV2({ a: "One", b: "Two" }, { a: "Un" }).join()).toMatch(/no fr twin for "b"/);
  });
});
