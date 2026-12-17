/**
 * Small text helpers for the version 2 screens. Pure: no React, no browser API.
 * scripts/v2-screens.mjs uses them too, so the sample games and the mocks say
 * exactly what the screens say.
 */
import type { GameResult, ScenarioFile } from "../engine/v2/types";
import { findItem } from "../engine/v2/engine";
import type en from "./strings/en.json";

export type Strings = typeof en;

/** Fill {placeholders} in a screen string. */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key]));
}

/** A score with its sign, using a real minus sign. */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `\u2212${Math.abs(n)}` : "0";
}

/** Role ids with the player's own role last: on a phone the reveal ends on your own card. */
export function rolesYoursLast(file: ScenarioFile, me: string): string[] {
  const ids = file.model.roles.map(r => r.id);
  return [...ids.filter(id => id !== me), me];
}

/** "The Journalist would have chosen A instead of B", one sentence per changed role. */
export function ifNobodyShared(file: ScenarioFile, s: Strings, result: GameResult): string {
  const { text } = file;
  const changed = result.noShare.changed.map(id => fill(s.reveal.ifNobodyChoice, {
    role: text.roles[id].name,
    a: text.options[result.noShare.choices[id]].label,
    b: text.options[result.choices[id]].label,
  }));
  return changed.length ? changed.join(" ") : s.reveal.ifNobodySame;
}

export interface NumbersView {
  tables: { title: string; rows: [string, string][] }[];
  lists: { title: string; items: string[] }[];
}

/** Everything behind "Show the numbers". */
export function numbersView(file: ScenarioFile, s: Strings, result: GameResult): NumbersView {
  const { model, text } = file;
  const me = result.humanRole;
  const mine = result.roles[me];
  const shareCost = (itemId: string): number =>
    Object.values(findItem(model, itemId).item.versions[result.state].cost).reduce((a, b) => a + b, 0);
  const percent = (p: number): number => Math.round(100 * p);
  return {
    tables: [
      { title: s.numbers.yours, rows: [
        ...Object.entries(mine.result).map(([m, n]): [string, string] => [text.roles[me].measures[m], signed(n)]),
        [s.numbers.total, signed(mine.total)],
      ] },
      { title: s.numbers.public, rows: [
        ...model.publicMeasures.map((m): [string, string] => [text.publicMeasures[m], signed(result.public[m])]),
        [s.numbers.total, signed(result.publicTotal)],
      ] },
    ],
    lists: [
      { title: s.numbers.combined, items: result.interactions.length ? result.interactions.map(id => text.interactions[id].label) : [s.numbers.none] },
      { title: s.numbers.sharing, items: [
        ...result.shares.map(x => fill(s.numbers.shareCost, { role: text.roles[x.from].name, n: signed(shareCost(x.item)) })),
        fill(s.numbers.withoutSharing, { n: signed(result.noShare.publicTotal) }),
      ] },
      { title: s.numbers.belief, items: model.roles.map(r => fill(s.numbers.beliefRow, {
        role: text.roles[r.id].name, before: percent(result.beliefs[r.id].before), after: percent(result.beliefs[r.id].after),
      })) },
    ],
  };
}
