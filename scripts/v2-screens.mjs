// Version 2: the text of every screen of one game, in order, built from the
// engine, the scenario text and the screen strings. The sample games
// (scripts/v2-samples.mjs) print it as plain text; the mocks (scripts/v2-mocks.mjs)
// lay it out as static pages. The real screens are in src/v2/; both use
// src/v2/text.ts for the parts that need joining.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { play } from "../src/engine/v2/engine.ts";
import { viewFor } from "../src/engine/v2/view.ts";
import { localize, accountAfter, resultsInWords } from "../src/engine/v2/narrative.ts";
import { fill, ifNobodyShared, numbersView, rolesYoursLast } from "../src/v2/text.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const json = path => JSON.parse(readFileSync(`${root}${path}`, "utf8"));

/** The scenario and screen strings for a language ("en" or "fr"). */
export function load(lang, slug = "synthetic-candidate") {
  const file = json(`src/scenarios-v2/${slug}/scenario.json`);
  return {
    file: lang === "en" ? file : localize(file, json(`src/scenarios-v2/${slug}/${lang}.json`)),
    strings: json(`src/v2/strings/${lang}.json`),
  };
}

/**
 * Every screen of one game. `input` is the engine input plus `predictions`.
 * Returns { result, screens }, each screen { id, title, blocks }.
 */
export function buildScreens(lang, input) {
  const { file, strings: s } = load(lang);
  const { model, text } = file;
  const me = input.humanRole;
  const result = play(model, input);
  const seat = viewFor(file, input, me, "shared");
  const name = id => text.roles[id].name;
  const nameIn = id => text.roles[id].nameIn;
  const label = optionId => text.options[optionId].label;
  const others = model.roles.filter(r => r.id !== me).map(r => r.id);
  const screens = [];
  const screen = (id, title, blocks) => screens.push({ id, title, blocks });

  // No entry card: version 2 opens on the role pick, from ?v2=1.
  screen("pick", s.pick.heading, [
    { t: "eyebrow", text: `${s.entry.title} · ${s.entry.time}` },
    { t: "h", text: s.pick.heading },
    { t: "p", text: s.pick.intro },
    ...model.roles.map(r => ({ t: "role", role: r.id, name: name(r.id), line: text.roles[r.id].brief, on: r.id === me, action: s.pick.choose })),
    { t: "button", label: s.pick.surprise, kind: "quiet" },
  ]);

  screen("briefing", s.briefing.heading, [
    { t: "eyebrow", text: `${file.icon} ${text.category}` },
    { t: "h", text: text.title },
    { t: "note", text: `${s.briefing.heading}. ${s.briefing.everyone}` },
    { t: "p", text: text.briefing },
    { t: "callout", label: s.briefing.stakes, text: text.stakes },
    { t: "button", label: s.briefing.next, kind: "primary" },
  ]);

  screen("intel", s.intel.heading, [
    { t: "seat", role: me, name: seat.me.name, line: seat.me.brief },
    { t: "h", text: s.intel.heading },
    { t: "note", text: s.intel.only },
    ...seat.items.map(i => ({ t: "item", role: me, text: i.text })),
    { t: "sub", text: s.intel.others },
    ...seat.locked.map(l => ({ t: "locked", role: l.role, name: l.name, line: l.knows, tag: s.intel.locked })),
    { t: "button", label: s.intel.next, kind: "primary" },
  ]);

  screen("share", s.share.heading, [
    { t: "seat", role: me, name: seat.me.name },
    { t: "h", text: s.share.heading },
    { t: "p", text: s.share.intro },
    ...seat.items.map(i => ({
      t: "shareItem", role: me, text: i.text, costLabel: s.share.cost, cost: i.cost, withLabel: s.share.with,
      chips: others.map(o => ({ role: o, label: name(o), on: input.humanShare?.item === i.id && input.humanShare?.to === o })),
    })),
    { t: "option", label: s.share.none, on: !input.humanShare, plain: true },
    { t: "button", label: s.share.confirm, kind: "primary" },
  ]);

  screen("shared", s.share.received, [
    { t: "seat", role: me, name: seat.me.name },
    ...(seat.sent
      ? [{ t: "sub", text: fill(s.share.youShared, { role: nameIn(seat.sent.to) }) }, { t: "item", role: me, text: seat.items.find(i => i.id === seat.sent.item).text }]
      : [{ t: "p", text: s.share.youQuiet }]),
    { t: "h", text: s.share.received },
    ...(seat.received.length
      ? seat.received.flatMap(r => [{ t: "sub", text: fill(s.share.from, { role: nameIn(r.from) }) }, { t: "item", role: r.from, text: r.text }])
      : [{ t: "p", text: s.share.nothing }]),
    { t: "button", label: s.share.next, kind: "primary" },
  ]);

  screen("predict", s.predict.heading, [
    { t: "seat", role: me, name: seat.me.name },
    { t: "h", text: s.predict.heading },
    { t: "p", text: s.predict.intro },
    ...others.map(o => ({
      t: "predict", role: o, prompt: text.roles[o].predict,
      options: model.roles.find(r => r.id === o).options.map(x => ({ label: label(x.id), on: input.predictions?.[o] === x.id })),
    })),
    { t: "button", label: s.predict.next, kind: "primary" },
    { t: "button", label: s.predict.skip, kind: "link" },
  ]);

  screen("commit", s.commit.heading, [
    { t: "seat", role: me, name: seat.me.name },
    { t: "h", text: s.commit.heading },
    { t: "p", text: s.commit.intro },
    ...seat.options.map(o => ({ t: "option", role: me, label: o.label, detail: o.detail, tension: o.tension, on: o.id === input.humanChoice })),
    { t: "button", label: s.commit.confirm, kind: "primary" },
  ]);

  // The reveal: one scrolling page, sections that open in turn.
  const words = resultsInWords(file, result);
  const sharedTag = itemId => {
    const share = result.shares.find(x => x.item === itemId);
    return share ? fill(s.reveal.sharedWith, { role: nameIn(share.to) }) : null;
  };
  const yoursLast = rolesYoursLast(file, me).map(id => model.roles.find(r => r.id === id));
  const sections = [
    { id: "knew", title: s.reveal.knew, blocks: yoursLast.map(r => ({
      t: "knew", role: r.id, name: name(r.id), you: r.id === me ? s.common.you : null,
      items: r.items.map(i => ({ text: r.id === me ? text.items[i.id][result.state].text : text.told[i.id][result.state], shared: sharedTag(i.id) })),
    })) },
    { id: "chose", title: s.reveal.chose, blocks: [
      ...yoursLast.map(r => {
        const predicted = r.id === me ? undefined : input.predictions?.[r.id] ?? null;
        return {
          t: "chose", role: r.id, name: name(r.id), you: r.id === me ? s.common.you : null, label: label(result.choices[r.id]),
          predicted: predicted === undefined ? null : predicted ? fill(s.reveal.predicted, { option: label(predicted) }) : s.reveal.noPrediction,
          verdict: predicted ? (predicted === result.choices[r.id] ? s.reveal.right : s.reveal.wrong) : null,
          right: predicted ? predicted === result.choices[r.id] : null,
        };
      }),
      ...(result.predictionsMade ? [{ t: "score", text: fill(s.reveal.score, { n: result.predictionsRight, total: result.predictionsMade }) }] : []),
    ] },
    { id: "truth", title: s.reveal.truth, blocks: [{ t: "truth", text: text.truth[result.state] }] },
    { id: "after", title: s.reveal.after, blocks: accountAfter(file, result).map(p => ({ t: "story", text: p })) },
    { id: "results", title: s.reveal.results, blocks: [
      { t: "result", role: me, label: s.reveal.yours, text: words.institution, level: result.roles[me].level },
      { t: "result", label: s.reveal.public, text: words.public, level: result.publicLevel },
    ] },
  ];
  if (result.noShare.differs) {
    sections.push({ id: "ifNobody", title: s.reveal.ifNobody, blocks: [
      { t: "p", text: ifNobodyShared(file, s, result) },
      { t: "result", label: s.reveal.ifNobodyPublic, text: text.publicLevels[result.noShare.publicLevel], level: result.noShare.publicLevel },
    ] });
  }
  const view = numbersView(file, s, result);
  const numbers = [
    { t: "p", text: s.numbers.intro },
    ...view.tables.map(x => ({ t: "table", ...x })),
    ...view.lists.map(x => ({ t: "list", ...x })),
  ];
  screen("reveal", s.reveal.heading, [
    { t: "seat", role: me, name: seat.me.name },
    { t: "h", text: s.reveal.heading },
    ...sections.map(sec => ({ t: "section", ...sec })),
    { t: "button", label: s.reveal.numbers, kind: "quiet" },
    { t: "section", id: "numbers", title: s.numbers.heading, blocks: numbers, behindButton: true },
    { t: "button", label: s.reveal.talk, kind: "primary" },
  ]);

  screen("talk", s.talk.heading, [
    { t: "h", text: s.talk.heading },
    ...text.discussion.map((q, i) => ({ t: "question", n: i + 1, text: q })),
    { t: "button", label: s.talk.again, kind: "primary" },
    { t: "button", label: s.talk.back, kind: "link" },
  ]);

  return { result, screens, strings: s, file };
}

/** The three sample games of the brief. Seeds were picked by hand so that each shows something different. */
export const SAMPLE_GAMES = [
  {
    slug: "1-ailab-synthetic",
    note: "AI Lab, video synthetic",
    input: { state: "synthetic", seed: 9,humanRole: "ailab", humanShare: { item: "lab_signature", to: "regulator" }, humanChoice: "lab_private",
      predictions: { regulator: "reg_wait", platform: "plat_label", journalist: "jour_source" } },
  },
  {
    slug: "2-platform-authentic",
    note: "Platform, video authentic (a wrong lead, shared between two computer roles, makes it worse)",
    input: { state: "authentic", seed: 47,humanRole: "platform", humanShare: null, humanChoice: "plat_label",
      predictions: { regulator: "reg_wait", journalist: "jour_break", ailab: "lab_silent" } },
  },
  {
    slug: "3-regulator-sharing-changes-outcome",
    note: "Regulator, video authentic, the player's share changes the outcome",
    input: { state: "authentic", seed: 45,humanRole: "regulator", humanShare: { item: "reg_complaint", to: "journalist" }, humanChoice: "reg_wait",
      predictions: { platform: "plat_none", journalist: "jour_source", ailab: "lab_silent" } },
  },
];
