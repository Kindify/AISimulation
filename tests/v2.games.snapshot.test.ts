/**
 * Version 2: twenty whole games, pinned. Numbers and ids only, so editing the
 * wording never breaks this, and changing a number or a rule always does.
 * After an approved balance change, run `npx vitest run -u` and review the diff.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { play } from "../src/engine/v2";
import type { GameInput, ScenarioFile } from "../src/engine/v2";

const { model }: ScenarioFile = JSON.parse(readFileSync(new URL("../src/scenarios-v2/synthetic-candidate/scenario.json", import.meta.url), "utf8"));

/** Game n: the roles, states, shares and choices rotate so that twenty games cover all of them. */
function inputFor(n: number): GameInput {
  const role = model.roles[n % 4];
  const others = model.roles.filter(r => r.id !== role.id);
  const round = Math.floor(n / 4);
  return {
    state: model.states[(n + round) % 2].id,
    seed: 100 + n,
    humanRole: role.id,
    // Every fourth round or so, the player shares nothing.
    humanShare: round === 3 ? null : { item: role.items[(n + round) % 3].id, to: others[round % 3].id },
    humanChoice: role.options[(n + round) % 3].id,
    predictions: Object.fromEntries(others.map((r, i) => [r.id, r.options[(round + i) % 3].id])),
  };
}

it("plays twenty seeded games exactly as approved", async () => {
  const games = Array.from({ length: 20 }, (_, n) => {
    const input = inputFor(n);
    const r = play(model, input);
    return JSON.stringify({
      seed: r.seed, state: r.state, role: r.humanRole,
      shares: r.shares.map(s => `${s.item}>${s.to}`),
      choices: r.choices,
      right: r.predictionsRight,
      interactions: r.interactions,
      public: r.public, publicLevel: r.publicLevel,
      roles: Object.fromEntries(Object.entries(r.roles).map(([id, x]) => [id, [x.total, x.level]])),
      beliefs: Object.fromEntries(Object.entries(r.beliefs).map(([id, b]) => [id, +b.after.toFixed(4)])),
      noShare: { changed: r.noShare.changed, publicTotal: r.noShare.publicTotal, publicLevel: r.noShare.publicLevel },
    });
  });
  await expect(`${games.join("\n")}\n`).toMatchFileSnapshot("./__snapshots__/v2-games.jsonl");
});
