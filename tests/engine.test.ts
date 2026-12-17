/**
 * Rules the outcome snapshot does not reach: overall grade, archetypes, the
 * slider thresholds and the game-over test. Each pins today's behaviour.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { overallGrade, commonsArchetype, GRADE_TABLE, GRADE_VALUE } from "../src/engine/governance";
import { biasForSlider, isPacingGameOver, INITIAL_PACING_STATE, pacingArchetype } from "../src/engine/pacing";

describe("engine purity", () => {
  it("imports no React and touches no browser API", () => {
    const top = new URL("../src/engine/", import.meta.url);
    const v2 = new URL("v2/", top);
    const files = [top, v2].flatMap(dir => readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile()).map(e => new URL(e.name, dir)));
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toMatch(/from ["'](react|i18next|\.\.\/i18n|\.\.\/scenarios["']|\.\.\/pacing["'])|window\.|document\.|localStorage|navigator\.|import\.meta/);
    }
  });
});

describe("governance grades", () => {
  it("grade table and grade values agree", () => {
    for (const [key, [letter]] of Object.entries(GRADE_TABLE)) expect(GRADE_VALUE[letter]).toBe(Number(key));
  });

  it("overall grade is the average rounded to the nearest half step", () => {
    expect(overallGrade([])).toBe("C");
    expect(overallGrade(["A"])).toBe("A");
    expect(overallGrade(["A", "B"])).toBe("A-");
    expect(overallGrade(["A", "F"])).toBe("C");
    expect(overallGrade(["B", "C"])).toBe("B-");
    expect(overallGrade(["D", "F"])).toBe("D-");
    expect(overallGrade(["F", "F", "D"])).toBe("D-");
    expect(overallGrade(["F", "F", "F", "D"])).toBe("D-");
    expect(overallGrade(["F", "F", "F", "F", "D"])).toBe("F");
    expect(overallGrade(["not a grade"])).toBe("C");
  });

  it("archetype groups minus grades with their letter", () => {
    expect(["A", "A-", "B", "B-", "C", "C-", "D", "D-", "F"].map(commonsArchetype)).toEqual([
      "aligned", "aligned", "imperfect", "imperfect", "fog", "fog", "fragmentation", "fragmentation", "fragmentation",
    ]);
  });
});

describe("pacing rules", () => {
  it("slider thresholds", () => {
    expect([0, 34, 35, 50, 65, 66, 100].map(biasForSlider)).toEqual(["speed", "speed", "balanced", "balanced", "balanced", "rigour", "rigour"]);
  });

  it("game-over test", () => {
    const s = INITIAL_PACING_STATE;
    expect(isPacingGameOver(s)).toBe(false);
    expect(isPacingGameOver({ ...s, bandwidth: 0 })).toBe(true);
    expect(isPacingGameOver({ ...s, captureRisk: 90 })).toBe(true);
    expect(isPacingGameOver({ ...s, captureRisk: 89 })).toBe(false);
    expect(isPacingGameOver({ ...s, obsolescenceRisk: 90 })).toBe(true);
    expect(isPacingGameOver({ ...s, publicTrust: 5 })).toBe(true);
    expect(isPacingGameOver({ ...s, publicTrust: 6 })).toBe(false);
  });

  it("archetype rule is checked in order", () => {
    const s = INITIAL_PACING_STATE;
    expect(pacingArchetype({ ...s, captureRisk: 60, obsolescenceRisk: 60 })).toBe("captured");
    expect(pacingArchetype({ ...s, obsolescenceRisk: 60, publicTrust: 0 })).toBe("museum");
    expect(pacingArchetype({ ...s, publicTrust: 25 })).toBe("discredited");
    expect(pacingArchetype({ ...s, credibility: 50, captureRisk: 39, obsolescenceRisk: 39 })).toBe("adaptive");
    expect(pacingArchetype({ ...s, credibility: 49 })).toBe("muddling");
  });
});
