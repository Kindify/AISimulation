/**
 * Pins today's outcomes so the engine can be moved without changing any result.
 *
 * Governance Game: every scenario, every one of the 81 decision combinations
 * (4 roles x 3 options), recording grade, the four clamped scores and the
 * indexes of the triggered interactions. Pacing Problem: all 81 paths (speed,
 * balanced or rigour for each of the four events), recording the final five
 * values, the archetype and whether the game ended early.
 *
 * The records live in tests/__snapshots__/*.jsonl, one record per line, so a
 * change to any single outcome shows up as a one-line diff.
 */
import { describe, expect, it } from "vitest";
import type { Scenario } from "../src/scenarios/types";
import events from "../src/pacing/events.json";
import { computeOutcome } from "../src/engine/governance";
import { playPacingPath, PACING_BIASES } from "../src/engine/pacing";

const scenarioModules = import.meta.glob<{ default: Scenario }>("../src/scenarios/*/scenario.json", { eager: true });
const scenarios = Object.values(scenarioModules)
  .map(m => m.default)
  .sort((a, b) => a.id.localeCompare(b.id));

function product<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, list) => acc.flatMap(prefix => list.map(x => [...prefix, x])), [[]]);
}

describe("Governance Game outcomes", () => {
  it("covers 8 scenarios x 81 combinations", () => {
    expect(scenarios.length).toBe(8);
  });

  it("matches the pinned snapshot", async () => {
    const lines: string[] = [];
    for (const s of scenarios) {
      const roles = Object.keys(s.options);
      const combos = product(roles.map(r => s.options[r].map(o => o.id)));
      expect(combos.length).toBe(81);
      for (const combo of combos) {
        const decisions = Object.fromEntries(roles.map((r, i) => [r, combo[i]]));
        const out = computeOutcome(s, decisions);
        lines.push(JSON.stringify({
          scenario: s.id,
          combo,
          grade: out.coordinationGrade,
          scores: {
            integrity: out.scores.integrity,
            trust: out.scores.trust,
            legitimacy: out.scores.legitimacy,
            rights: out.scores.rights,
          },
          interactions: out.triggeredInteractions.map(i => i._idx),
        }));
      }
    }
    expect(lines.length).toBe(648);
    await expect(lines.join("\n") + "\n").toMatchFileSnapshot("./__snapshots__/governance-outcomes.jsonl");
  });
});

// ─── Pacing Problem ─────────────────────────────────────────
// Before the move, PacingProblem.tsx kept these rules inline in React state
// updates; the snapshot was recorded from a line-for-line transcription of them
// (see the commit that added this file). It now runs src/engine/pacing.ts.
describe("Pacing Problem outcomes", () => {
  it("matches the pinned snapshot", async () => {
    expect(events.length).toBe(4);
    const paths = product(events.map(() => PACING_BIASES));
    expect(paths.length).toBe(81);
    const lines = paths.map(path => JSON.stringify({ path, ...playPacingPath(events, path) }));
    await expect(lines.join("\n") + "\n").toMatchFileSnapshot("./__snapshots__/pacing-outcomes.jsonl");
  });
});
