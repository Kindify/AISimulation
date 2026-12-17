// @vitest-environment jsdom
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
// Today the rules live inside the React screens. They move to src/engine/ in the next commit.
import { computeOutcome } from "../src/EpistemicCommons";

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
// PacingProblem.tsx keeps its rules inline in React state updates, so there is
// nothing to import yet. This is a line-for-line transcription of today's
// submitChoice update, gameOver test and debrief archetype rule. After the move
// it is replaced by calls to src/engine/pacing.ts, against the same snapshot.
type Bias = "speed" | "balanced" | "rigour";
const BIASES: Bias[] = ["speed", "balanced", "rigour"];
const OUTCOME_KEY = { speed: "speedOutcome", balanced: "balancedOutcome", rigour: "rigourOutcome" } as const;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function playPacing(path: Bias[]) {
  let state = { bandwidth: 100, credibility: 60, captureRisk: 15, obsolescenceRisk: 15, publicTrust: 65 };
  const gameOver = () => state.bandwidth <= 0 || state.captureRisk >= 90 || state.obsolescenceRisk >= 90 || state.publicTrust <= 5;
  let played = 0;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const outcome = ev[OUTCOME_KEY[path[i]]];
    state = {
      bandwidth: clamp(state.bandwidth - ev.bandwidthCost, 0, 100),
      credibility: clamp(state.credibility + outcome.credibility, 0, 100),
      captureRisk: clamp(state.captureRisk + outcome.capture, 0, 100),
      obsolescenceRisk: clamp(state.obsolescenceRisk + outcome.obsolescence, 0, 100),
      publicTrust: clamp(state.publicTrust + outcome.publicTrust, 0, 100),
    };
    played++;
    if (gameOver()) break;
  }
  let archetype = "muddling";
  if (state.captureRisk >= 60) archetype = "captured";
  else if (state.obsolescenceRisk >= 60) archetype = "museum";
  else if (state.publicTrust <= 25) archetype = "discredited";
  else if (state.credibility >= 50 && state.captureRisk < 40 && state.obsolescenceRisk < 40) archetype = "adaptive";
  return { final: state, archetype, endedEarly: played < events.length };
}

describe("Pacing Problem outcomes", () => {
  it("matches the pinned snapshot", async () => {
    expect(events.length).toBe(4);
    const paths = product(events.map(() => BIASES));
    expect(paths.length).toBe(81);
    const lines = paths.map(path => JSON.stringify({ path, ...playPacing(path) }));
    await expect(lines.join("\n") + "\n").toMatchFileSnapshot("./__snapshots__/pacing-outcomes.jsonl");
  });
});
