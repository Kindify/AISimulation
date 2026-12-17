/**
 * What one seat may see before the reveal. Online play and role links will send
 * exactly this to a player and nothing else.
 *
 * A view holds resolved text, never a state id: the two versions of an item are
 * keyed by state in the scenario file, so handing a seat the key would hand it
 * the truth. A view never holds another role's items (unless that role shared
 * one with this seat), another role's choice, or any number from the model.
 */
import type { GameInput, ScenarioFile } from "./types";
import { decideShares, findItem, roleOf } from "./engine";

export type ViewStage = "intel" | "shared";

export interface SeatView {
  role: string;
  stage: ViewStage;
  title: string;
  briefing: string;
  stakes: string;
  me: { name: string; brief: string };
  /** The seat's own items. */
  items: { id: string; text: string; cost: string }[];
  /** The other three seats: a name and one line on what kind of thing they know. */
  locked: { role: string; name: string; knows: string }[];
  options: { id: string; label: string; detail: string; tension: string }[];
  /** What this seat shared, once sharing is done. */
  sent: { item: string; to: string } | null;
  /** Items other seats shared with this one, once sharing is done. */
  received: { from: string; fromName: string; text: string }[];
}

/**
 * `stage: "intel"` is the seat before anyone shares. `stage: "shared"` adds what
 * this seat sent and what it was sent. `setup.humanShare` is only read at "shared".
 */
export function viewFor(
  file: ScenarioFile,
  setup: Pick<GameInput, "state" | "seed" | "humanRole" | "humanShare">,
  roleId: string,
  stage: ViewStage,
): SeatView {
  const { model, text } = file;
  const role = roleOf(model, roleId);
  const shares = stage === "shared" ? decideShares(model, setup) : [];
  const mine = shares.find(s => s.from === roleId);
  return {
    role: roleId,
    stage,
    title: text.title,
    briefing: text.briefing,
    stakes: text.stakes,
    me: { name: text.roles[roleId].name, brief: text.roles[roleId].brief },
    items: role.items.map(item => ({ id: item.id, ...text.items[item.id][setup.state] })),
    locked: model.roles.filter(r => r.id !== roleId).map(r => ({ role: r.id, name: text.roles[r.id].name, knows: text.roles[r.id].knows })),
    options: role.options.map(o => ({ id: o.id, label: text.options[o.id].label, detail: text.options[o.id].detail, tension: text.options[o.id].tension })),
    sent: mine ? { item: mine.item, to: mine.to } : null,
    received: shares.filter(s => s.to === roleId).map(s => ({
      from: s.from,
      fromName: text.roles[s.from].name,
      text: text.told[findItem(model, s.item).item.id][setup.state],
    })),
  };
}
