/**
 * Joins text to a game result. Pure: text comes in as data, strings go out.
 *
 * "72 hours later" is assembled from written pieces, never written per
 * combination. The joining rules, in order:
 *
 *  1. The opening line for the true state.
 *  2. Of the interactions that fired, tell at most `maxInteractionLines`: the ones
 *     with the largest effect on the public, in either direction.
 *  3. Go through the roles in `narrative.order`. Each role gets its choice
 *     sentence for the true state, unless a told interaction lists the role under
 *     `covers` (its sentence already says what that role did).
 *  4. A told interaction is placed straight after the later of its two roles.
 *  5. The closing line for the broad outcome: public level 0 or 1 is "bad",
 *     2 is "mixed", 3 or 4 is "good".
 */
import type { GameResult, Outcome, ScenarioFile, ScenarioText } from "./types";
import { optionOwner } from "./engine";

/** The scenario with its text replaced by a translation of the same shape. */
export function localize(file: ScenarioFile, overlay?: ScenarioText | null): ScenarioFile {
  return overlay ? { ...file, text: overlay } : file;
}

export type BroadOutcome = "bad" | "mixed" | "good";

export function broadOutcome(publicLevel: number): BroadOutcome {
  return publicLevel <= 1 ? "bad" : publicLevel === 2 ? "mixed" : "good";
}

const magnitude = (v: Record<string, number>): number => Math.abs(Object.values(v).reduce((a, b) => a + b, 0));

/** Ids of the interactions the account tells, most important first. */
export function toldInteractions(file: ScenarioFile, state: string, outcome: Outcome): string[] {
  const { model } = file;
  return model.interactions
    .filter(ix => outcome.interactions.includes(ix.id))
    .map((ix, index) => ({ id: ix.id, size: magnitude(ix.effects[state].public), index }))
    .sort((a, b) => b.size - a.size || a.index - b.index)
    .slice(0, model.narrative.maxInteractionLines)
    .map(x => x.id);
}

/** The "72 hours later" account as paragraphs: opening, what happened, closing. */
export function accountAfter(file: ScenarioFile, result: GameResult): string[] {
  const { model, text } = file;
  const state = result.state;
  const order = model.narrative.order;
  const told = toldInteractions(file, state, result).map(id => model.interactions.find(ix => ix.id === id)!);
  const covered = new Set(told.flatMap(ix => ix.covers ?? []));
  const placeOf = (pair: [string, string]): string => {
    const roles = pair.map(optionId => optionOwner(model, optionId).id);
    return roles.sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
  };

  const middle: string[] = [];
  for (const roleId of order) {
    if (!covered.has(roleId)) middle.push(text.options[result.choices[roleId]].after[state]);
    for (const ix of told) if (placeOf(ix.pair) === roleId) middle.push(text.interactions[ix.id].after[state]);
  }
  return [text.after.opening[state], ...middle, text.after.closing[broadOutcome(result.publicLevel)]];
}

/** The two results in words: the player's institution, and the public. */
export function resultsInWords(file: ScenarioFile, result: GameResult): { institution: string; public: string } {
  return {
    institution: file.text.roles[result.humanRole].levels[result.roles[result.humanRole].level],
    public: file.text.publicLevels[result.publicLevel],
  };
}
