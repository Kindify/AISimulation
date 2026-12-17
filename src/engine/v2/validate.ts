/**
 * Validator for version 2 scenario files. Pure: it takes parsed JSON and
 * returns a list of error strings, empty when the file is sound. The build
 * script (scripts/validate-scenarios-v2.mjs) and the tests both call it.
 */
import type { ScenarioFile, ScenarioModel } from "./types";
import { beliefFromItems } from "./engine";

type Json = unknown;
const isObj = (v: Json): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: Json): v is number => typeof v === "number" && Number.isFinite(v);
const sumOf = (v: Record<string, Json>): number => Object.values(v).reduce<number>((a, b) => a + (isNum(b) ? b : 0), 0);

/** Text rules for one string. `french` adds the French spacing and quote rules. */
export function textProblems(value: string, french: boolean): string[] {
  const out: string[] = [];
  if (!value.trim()) out.push("is empty");
  if (/[\u2014\u2015]| -- /.test(value)) out.push("contains an em dash");
  if (french) {
    if (/[^\s\u00a0\u202f][:;?!](?![/\d])/.test(value)) out.push("needs a space before : ; ? or !");
    if (/["\u201c\u201d]/.test(value)) out.push("uses English quotation marks instead of « »");
  }
  return out;
}

/** Every string leaf of a text tree, with its path. */
function leaves(node: Json, path: string, out: { path: string; value: Json }[]): void {
  if (Array.isArray(node)) node.forEach((v, i) => leaves(v, `${path}[${i}]`, out));
  else if (isObj(node)) for (const [k, v] of Object.entries(node)) leaves(v, path ? `${path}.${k}` : k, out);
  else out.push({ path, value: node });
}

/** Two text trees must have the same shape: every string has a twin, nothing extra. */
export function compareText(source: Json, translation: Json, lang: string, errors: string[]): void {
  const a: { path: string; value: Json }[] = [], b: { path: string; value: Json }[] = [];
  leaves(source, "", a); leaves(translation, "", b);
  const have = new Map(b.map(x => [x.path, x.value]));
  const want = new Set(a.map(x => x.path));
  for (const x of a) if (typeof have.get(x.path) !== "string") errors.push(`${lang}: no ${lang} twin for "${x.path}"`);
  for (const x of b) if (!want.has(x.path)) errors.push(`${lang}: "${x.path}" has no English source`);
  for (const x of b) if (typeof x.value === "string") for (const p of textProblems(x.value, lang === "fr")) errors.push(`${lang}: "${x.path}" ${p}`);
}

function checkVec(v: Json, allowed: string[], where: string, errors: string[], limit = 12): void {
  if (!isObj(v)) { errors.push(`${where} must be an object of numbers`); return; }
  for (const [k, n] of Object.entries(v)) {
    if (!allowed.includes(k)) errors.push(`${where} has unknown measure "${k}"`);
    if (!isNum(n) || Math.abs(n) > limit) errors.push(`${where}.${k} must be a number from -${limit} to ${limit}`);
  }
}

function checkRow(v: Json, ids: string[], where: string, errors: string[]): void {
  if (!isObj(v)) { errors.push(`${where} is missing`); return; }
  if (Object.keys(v).sort().join() !== [...ids].sort().join()) errors.push(`${where} must name exactly this role's options`);
  if (Object.values(v).some(p => !isNum(p) || p < 0 || p > 1) || Math.abs(sumOf(v) - 1) > 0.001) errors.push(`${where} must be chances that sum to 1`);
}

function checkLevels(v: Json, where: string, errors: string[]): void {
  if (!Array.isArray(v) || v.length !== 4 || v.some((n, i) => !isNum(n) || (i > 0 && n <= v[i - 1]))) errors.push(`${where} must be 4 rising numbers`);
}

function checkModel(model: ScenarioModel, errors: string[]): { states: string[]; options: Map<string, string> } {
  const states = Array.isArray(model.states) ? model.states.map(s => s.id) : [];
  const options = new Map<string, string>();
  if (states.length !== 2) errors.push(`model.states must have exactly 2 states`);
  else if (Math.abs(model.states[0].probability + model.states[1].probability - 1) > 0.001) errors.push(`model.states probabilities must sum to 1`);
  const pub = model.publicMeasures ?? [];
  if (!(model.temperature?.choice > 0) || !(model.temperature?.share > 0)) errors.push(`model.temperature needs choice and share above 0`);
  if (!(model.clearMargin > 0)) errors.push(`model.clearMargin must be above 0`);
  checkLevels(model.levels?.public, "model.levels.public", errors);
  const roleIds = (model.roles ?? []).map(r => r.id);
  if (roleIds.length < 2 || new Set(roleIds).size !== roleIds.length) errors.push(`model.roles needs 2 or more roles with distinct ids`);
  if ([...(model.narrative?.order ?? [])].sort().join() !== [...roleIds].sort().join()) errors.push(`model.narrative.order must list every role once`);
  if (!(model.narrative?.maxInteractionLines >= 0)) errors.push(`model.narrative.maxInteractionLines is missing`);

  for (const role of model.roles ?? []) {
    const at = `role ${role.id}`;
    if (!Array.isArray(role.measures) || role.measures.length !== 2) { errors.push(`${at}: needs exactly 2 measures`); continue; }
    if (!isNum(role.w) || role.w < 0) errors.push(`${at}: w must be 0 or more`);
    if (!isNum(role.leverage) || role.leverage < 0) errors.push(`${at}: leverage must be 0 or more`);
    checkLevels(model.levels?.role?.[role.id], `model.levels.role.${role.id}`, errors);
    const optionIds = (role.options ?? []).map(o => o.id);
    if (optionIds.length !== 3) errors.push(`${at}: needs exactly 3 options`);
    if ((role.options ?? []).filter(o => o.transparent).length !== 1) errors.push(`${at}: exactly one option must be marked transparent`);
    for (const option of role.options ?? []) {
      if (options.has(option.id)) errors.push(`duplicate option id "${option.id}"`);
      options.set(option.id, role.id);
      for (const s of states) {
        const r = option.results?.[s];
        if (!isObj(r)) { errors.push(`option ${option.id}: no results for state "${s}"`); continue; }
        if (!isObj(r.role) || !isObj(r.public)) { errors.push(`option ${option.id}: state "${s}" needs both a role result and a public result`); continue; }
        checkVec(r.role, role.measures, `option ${option.id}.${s}.role`, errors);
        checkVec(r.public, pub, `option ${option.id}.${s}.public`, errors);
      }
    }
    if (!Array.isArray(role.items) || role.items.length < 2) errors.push(`${at}: needs 2 or more items`);
    let silent = 0, itemsSound = true;
    for (const item of role.items ?? []) {
      let saysNothing = true;
      for (const s of states) {
        const v = item.versions?.[s];
        if (!isObj(v)) { errors.push(`item ${item.id}: no version for state "${s}"`); itemsSound = false; saysNothing = false; continue; }
        if (v.says !== null) {
          saysNothing = false;
          if (!isNum(v.says) || v.says <= 0 || v.says >= 1) { errors.push(`item ${item.id}.${s}.says must be null or between 0 and 1`); itemsSound = false; }
        }
        if (!isNum(v.strength) || v.strength < 0 || v.strength > 1) errors.push(`item ${item.id}.${s}.strength must be between 0 and 1`);
        checkVec(v.cost, role.measures, `item ${item.id}.${s}.cost`, errors);
        if (isObj(v.cost) && Object.values(v.cost).some(n => isNum(n) && n > 0)) errors.push(`item ${item.id}.${s}.cost must not be positive`);
        if (v.publicEffect !== undefined) checkVec(v.publicEffect, pub, `item ${item.id}.${s}.publicEffect`, errors);
      }
      if (saysNothing) silent++;
      if (item.leans !== undefined) checkRow(item.leans, optionIds, `item ${item.id}.leans`, errors);
    }
    if (silent === 0) errors.push(`${at}: needs at least one item that says nothing about the truth`);
    for (const s of states) {
      const b = role.belief?.[s];
      if (!isNum(b) || b <= 0 || b >= 1) { errors.push(`${at}: belief for state "${s}" must be between 0 and 1`); continue; }
      if (itemsSound && states.length === 2 && Math.abs(b - beliefFromItems(model, role, s)) > 0.01) {
        errors.push(`${at}: belief ${b} for state "${s}" does not match its items (they add up to ${beliefFromItems(model, role, s).toFixed(3)})`);
      }
      checkRow(role.tendencies?.[s], optionIds, `${at}: tendencies.${s}`, errors);
    }
  }

  const pairs = new Set<string>();
  let needsBoth = 0;
  for (const ix of model.interactions ?? []) {
    const at = `interaction ${ix.id}`;
    if (!Array.isArray(ix.pair) || ix.pair.length !== 2 || ix.pair.some(p => !options.has(p))) { errors.push(`${at}: pair must be 2 known option ids`); continue; }
    if (options.get(ix.pair[0]) === options.get(ix.pair[1])) errors.push(`${at}: pairs two options of the same role`);
    const key = [...ix.pair].sort().join("+");
    if (pairs.has(key)) errors.push(`${at}: duplicates pair ${key}`);
    pairs.add(key);
    if (ix.kind === "needs-both") needsBoth++;
    else if (ix.kind !== "clash") errors.push(`${at}: kind must be needs-both or clash`);
    for (const r of ix.covers ?? []) if (!roleIds.includes(r)) errors.push(`${at}: covers unknown role "${r}"`);
    for (const s of states) {
      const fx = ix.effects?.[s];
      if (!isObj(fx)) { errors.push(`${at}: no effects for state "${s}"`); continue; }
      checkVec(fx.public, pub, `${at}.${s}.public`, errors);
      for (const [roleId, v] of Object.entries(isObj(fx.role) ? fx.role : {})) {
        const role = model.roles.find(r => r.id === roleId);
        if (!role) errors.push(`${at}.${s}.role names unknown role "${roleId}"`);
        else checkVec(v, role.measures, `${at}.${s}.role.${roleId}`, errors);
      }
    }
  }
  if ((model.interactions ?? []).length < 4) errors.push(`needs at least 4 interactions`);
  if (needsBoth * 2 < (model.interactions ?? []).length) errors.push(`at least half the interactions must be of kind needs-both`);
  return { states, options };
}

/** The shape the text must have for this model: a tree of "" placeholders. */
function textSkeleton(model: ScenarioModel, states: string[]): Json {
  const perState = () => Object.fromEntries(states.map(s => [s, ""]));
  return {
    title: "", category: "", briefing: "", stakes: "",
    truth: perState(),
    roles: Object.fromEntries(model.roles.map(r => [r.id, {
      name: "", nameIn: "", brief: "", knows: "", predict: "",
      measures: Object.fromEntries((r.measures ?? []).map(m => [m, ""])),
      levels: ["", "", "", "", ""],
    }])),
    items: Object.fromEntries(model.roles.flatMap(r => (r.items ?? []).map(i => [i.id, Object.fromEntries(states.map(s => [s, { text: "", cost: "" }]))]))),
    told: Object.fromEntries(model.roles.flatMap(r => (r.items ?? []).map(i => [i.id, perState()]))),
    options: Object.fromEntries(model.roles.flatMap(r => (r.options ?? []).map(o => [o.id, { label: "", detail: "", tension: "", after: perState() }]))),
    interactions: Object.fromEntries((model.interactions ?? []).map(ix => [ix.id, { label: "", after: perState() }])),
    publicMeasures: Object.fromEntries((model.publicMeasures ?? []).map(m => [m, ""])),
    publicLevels: ["", "", "", "", ""],
    after: { opening: perState(), closing: { bad: "", mixed: "", good: "" } },
  };
}

/** Validate one scenario file and its translations. Returns error strings; none means sound. */
export function validateScenarioV2(file: Json, overlays: Record<string, Json> = {}): string[] {
  const errors: string[] = [];
  if (!isObj(file)) return ["scenario.json is not an object"];
  if (typeof file.id !== "string" || !file.id) errors.push(`missing "id"`);
  if (file.version !== 2) errors.push(`"version" must be 2`);
  if (typeof file.icon !== "string" || !file.icon) errors.push(`missing "icon"`);
  if (!isObj(file.model)) return [...errors, `missing "model"`];
  if (!isObj(file.text)) return [...errors, `missing "text"`];
  const scenario = file as unknown as ScenarioFile;
  let states: string[] = [];
  try {
    states = checkModel(scenario.model, errors).states;
  } catch (e) {
    return [...errors, `model is malformed: ${(e as Error).message}`];
  }

  // English text: every string the model calls for is there, plus two or more discussion questions.
  const need: { path: string; value: Json }[] = [], have: { path: string; value: Json }[] = [];
  leaves(textSkeleton(scenario.model, states), "", need);
  leaves(file.text, "", have);
  const present = new Map(have.map(x => [x.path, x.value]));
  for (const x of need) if (typeof present.get(x.path) !== "string") errors.push(`text: missing "${x.path}"`);
  const wanted = new Set(need.map(x => x.path));
  for (const x of have) {
    if (!wanted.has(x.path) && !/^discussion\[\d+\]$/.test(x.path)) errors.push(`text: "${x.path}" matches nothing in the model`);
    if (typeof x.value !== "string") errors.push(`text: "${x.path}" is not a string`);
    else for (const p of textProblems(x.value, false)) errors.push(`text: "${x.path}" ${p}`);
  }
  if (!Array.isArray(file.text.discussion) || file.text.discussion.length < 2) errors.push(`text: needs 2 or more discussion questions`);

  // Translations: at least French, each with exactly the shape of the English text.
  if (!("fr" in overlays)) errors.push(`no French translation (fr.json): every string needs a French twin`);
  for (const [lang, overlay] of Object.entries(overlays)) {
    if (!isObj(overlay)) errors.push(`${lang}: translation is not an object`);
    else compareText(file.text, overlay, lang, errors);
  }
  return errors;
}

/** Validate the screen strings (src/v2/strings): same keys in both, same placeholders, text rules. */
export function validateStringsV2(en: Json, fr: Json): string[] {
  const errors: string[] = [];
  if (!isObj(en) || !isObj(fr)) return ["screen strings must be objects"];
  compareText(en, fr, "fr", errors);
  const a: { path: string; value: Json }[] = [], b: { path: string; value: Json }[] = [];
  leaves(en, "", a); leaves(fr, "", b);
  const french = new Map(b.map(x => [x.path, x.value]));
  const holes = (s: Json): string => (typeof s === "string" ? (s.match(/\{\w+\}/g) ?? []).sort().join() : "");
  for (const x of a) {
    if (typeof x.value === "string") for (const p of textProblems(x.value, false)) errors.push(`en: "${x.path}" ${p}`);
    if (french.has(x.path) && holes(x.value) !== holes(french.get(x.path))) errors.push(`fr: "${x.path}" does not use the same {placeholders} as English`);
  }
  return errors;
}
