/**
 * Version 2 game rules. Pure: no React, no browser API, no text.
 *
 *   play(model, { state, seed, humanRole, humanShare, humanChoice }) -> full result
 *
 * Same input, same result. Computer roles follow one rule for every role; all
 * differences between roles are numbers in the scenario file.
 */
import type {
  GameInput, GameResult, InteractionModel, ItemModel, Outcome, RoleModel, ScenarioModel, Share, Vec,
} from "./types";
import { draw, pick, softmax } from "./rng";

const sum = (v: Vec | undefined): number => (v ? Object.values(v).reduce((a, b) => a + b, 0) : 0);
const logit = (p: number): number => Math.log(p / (1 - p));
const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
const clampP = (p: number): number => Math.min(0.999, Math.max(0.001, p));

export function roleOf(model: ScenarioModel, roleId: string): RoleModel {
  const role = model.roles.find(r => r.id === roleId);
  if (!role) throw new Error(`unknown role "${roleId}"`);
  return role;
}

export function findItem(model: ScenarioModel, itemId: string): { role: RoleModel; item: ItemModel } {
  for (const role of model.roles) {
    const item = role.items.find(i => i.id === itemId);
    if (item) return { role, item };
  }
  throw new Error(`unknown item "${itemId}"`);
}

export function optionOwner(model: ScenarioModel, optionId: string): RoleModel {
  const role = model.roles.find(r => r.options.some(o => o.id === optionId));
  if (!role) throw new Error(`unknown option "${optionId}"`);
  return role;
}

/** Level 0 to 4 for a total, from the four lower bounds of levels 1 to 4. */
export function levelFor(total: number, bounds: number[]): number {
  let level = 0;
  for (const b of bounds) if (total >= b) level++;
  return level;
}

/**
 * How much an item moves a belief, in log-odds: the gap between what the item
 * alone supports and the prior. Zero for an item that says nothing about the truth.
 */
function evidence(model: ScenarioModel, item: ItemModel, state: string): number {
  const says = item.versions[state].says;
  if (says === null) return 0;
  return logit(clampP(says)) - logit(clampP(model.states[0].probability));
}

/** A role's belief after it is shown items: its own evidence plus the evidence of each item received. */
export function beliefAfter(model: ScenarioModel, role: RoleModel, state: string, shares: Share[]): number {
  let x = logit(clampP(role.belief[state]));
  for (const s of shares) if (s.to === role.id) x += evidence(model, findItem(model, s.item).item, state);
  return sigmoid(x);
}

/** What `viewer` expects `other` to do in a state: the base table, unless `other` shared an item that shows its hand. */
function expected(model: ScenarioModel, viewer: string, other: RoleModel, state: string, shares: Share[]): Vec {
  let table = other.tendencies[state];
  for (const s of shares) {
    if (s.to !== viewer || s.from !== other.id) continue;
    const leans = findItem(model, s.item).item.leans;
    if (leans) table = leans;
  }
  return table;
}

/** Expected role result + w x expected public result of each option, given a belief. */
export function optionUtilities(model: ScenarioModel, role: RoleModel, belief: number, shares: Share[]): number[] {
  const weights = [belief, 1 - belief];
  return role.options.map(option => {
    let utility = 0;
    model.states.forEach((st, i) => {
      const base = option.results[st.id];
      let u = sum(base.role) + role.w * sum(base.public);
      for (const ix of model.interactions) {
        const mine = ix.pair.indexOf(option.id);
        if (mine < 0) continue;
        const partnerId = ix.pair[1 - mine];
        const partner = optionOwner(model, partnerId);
        const chance = expected(model, role.id, partner, st.id, shares)[partnerId] ?? 0;
        const fx = ix.effects[st.id];
        u += chance * (sum(fx.role?.[role.id]) + role.w * sum(fx.public));
      }
      utility += weights[i] * u;
    });
    return utility;
  });
}

/** Every (item, recipient) a role could share, with its utility: w x expected public gain, less the role cost. */
export function shareUtilities(model: ScenarioModel, role: RoleModel, state: string): { item: string; to: string; utility: number }[] {
  const out: { item: string; to: string; utility: number }[] = [];
  for (const item of role.items) {
    const version = item.versions[state];
    for (const other of model.roles) {
      if (other.id === role.id) continue;
      const gain = other.leverage * version.strength + sum(version.publicEffect);
      out.push({ item: item.id, to: other.id, utility: role.w * gain + sum(version.cost) });
    }
  }
  return out;
}

/** The share each computer role makes (or not), plus the human's. Decided at the same time: nobody sees another's share first. */
export function decideShares(model: ScenarioModel, input: Pick<GameInput, "state" | "seed" | "humanRole" | "humanShare">): Share[] {
  const shares: Share[] = [];
  for (const role of model.roles) {
    if (role.id === input.humanRole) {
      if (input.humanShare) shares.push({ from: role.id, item: input.humanShare.item, to: input.humanShare.to });
      continue;
    }
    const candidates = shareUtilities(model, role, input.state);
    // Staying quiet has utility 0 and is always a candidate.
    const probabilities = softmax([0, ...candidates.map(c => c.utility)], model.temperature.share);
    const chosen = pick(probabilities, draw(input.seed, `share:${role.id}`));
    if (chosen > 0) shares.push({ from: role.id, item: candidates[chosen - 1].item, to: candidates[chosen - 1].to });
  }
  return shares;
}

/** Each computer role's choice given what was shared. The human's choice is taken as given. */
export function decideChoices(model: ScenarioModel, input: GameInput, shares: Share[]): Record<string, string> {
  const choices: Record<string, string> = {};
  for (const role of model.roles) {
    if (role.id === input.humanRole) { choices[role.id] = input.humanChoice; continue; }
    const belief = beliefAfter(model, role, input.state, shares);
    const probabilities = softmax(optionUtilities(model, role, belief, shares), model.temperature.choice);
    choices[role.id] = role.options[pick(probabilities, draw(input.seed, `choice:${role.id}`))].id;
  }
  return choices;
}

function add(into: Vec, from: Vec | undefined): void {
  if (from) for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v;
}

export function firedInteractions(model: ScenarioModel, choices: Record<string, string>): InteractionModel[] {
  const chosen = new Set(Object.values(choices));
  return model.interactions.filter(ix => chosen.has(ix.pair[0]) && chosen.has(ix.pair[1]));
}

/** Role results and public result for a set of choices and shares in a state. */
export function outcomeOf(model: ScenarioModel, state: string, choices: Record<string, string>, shares: Share[]): Outcome {
  const pub: Vec = Object.fromEntries(model.publicMeasures.map(m => [m, 0]));
  const results: Record<string, Vec> = Object.fromEntries(model.roles.map(r => [r.id, { [r.measures[0]]: 0, [r.measures[1]]: 0 }]));
  for (const role of model.roles) {
    const option = role.options.find(o => o.id === choices[role.id]);
    if (!option) throw new Error(`role "${role.id}" has no option "${choices[role.id]}"`);
    add(pub, option.results[state].public);
    add(results[role.id], option.results[state].role);
  }
  const fired = firedInteractions(model, choices);
  for (const ix of fired) {
    add(pub, ix.effects[state].public);
    for (const [roleId, v] of Object.entries(ix.effects[state].role ?? {})) add(results[roleId], v);
  }
  for (const s of shares) {
    const version = findItem(model, s.item).item.versions[state];
    add(results[s.from], version.cost);
    add(pub, version.publicEffect);
  }
  const publicTotal = sum(pub);
  return {
    choices,
    interactions: fired.map(ix => ix.id),
    public: pub,
    publicTotal,
    publicLevel: levelFor(publicTotal, model.levels.public),
    roles: Object.fromEntries(model.roles.map(r => {
      const total = sum(results[r.id]);
      return [r.id, { result: results[r.id], total, level: levelFor(total, model.levels.role[r.id]) }];
    })),
  };
}

/** Play one whole game. */
export function play(model: ScenarioModel, input: GameInput): GameResult {
  const shares = decideShares(model, input);
  const choices = decideChoices(model, input, shares);
  const outcome = outcomeOf(model, input.state, choices, shares);

  // The same game with all sharing removed: same seed, so the same draws.
  const quietChoices = decideChoices(model, input, []);
  const quiet = outcomeOf(model, input.state, quietChoices, []);
  const changed = model.roles.map(r => r.id).filter(id => quietChoices[id] !== choices[id]);

  const predicted = Object.entries(input.predictions ?? {}).filter(([role, opt]) => role !== input.humanRole && opt);
  return {
    ...outcome,
    state: input.state,
    seed: input.seed,
    humanRole: input.humanRole,
    shares,
    beliefs: Object.fromEntries(model.roles.map(r => [r.id, {
      before: r.belief[input.state],
      after: beliefAfter(model, r, input.state, shares),
    }])),
    predictionsMade: predicted.length,
    predictionsRight: predicted.filter(([role, opt]) => choices[role] === opt).length,
    noShare: { ...quiet, changed, differs: changed.length > 0 || quiet.publicLevel !== outcome.publicLevel },
  };
}

/** The belief a role's own items add up to. The validator checks it against the written belief. */
export function beliefFromItems(model: ScenarioModel, role: RoleModel, state: string): number {
  let x = logit(clampP(model.states[0].probability));
  for (const item of role.items) x += evidence(model, item, state);
  return sigmoid(x);
}
