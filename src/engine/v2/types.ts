/**
 * Version 2 scenario schema and game types.
 *
 * A scenario file has two parts. `model` holds every number the engine reads.
 * `text` holds every player-facing string in English. The French file (fr.json)
 * has exactly the shape of `text`. The engine reads `model` only; text is joined
 * to a result afterwards (see narrative.ts and view.ts).
 */

export type Vec = Record<string, number>;

/** One version of an intelligence item: what the role holds when the hidden state is this one. */
export interface ItemVersion {
  /**
   * The chance that the first state is true (for this scenario: that the video is
   * synthetic) that this item alone supports, starting from the prior. `null`
   * means the item says nothing about the truth.
   */
  says: number | null;
  /** 0 to 1. How much a recipient learns from it. Computer roles use it to judge what is worth sharing. */
  strength: number;
  /** What sharing it costs the sharer's institution, in its two role measures. */
  cost: Vec;
  /** What sharing it does to the public measures directly, if anything. */
  publicEffect?: Vec;
}

export interface ItemModel {
  id: string;
  /**
   * If present, the item tells a recipient what the sharer is likely to do.
   * It replaces the recipient's base tendencies for the sharer.
   */
  leans?: Vec;
  versions: Record<string, ItemVersion>;
}

export interface OptionModel {
  id: string;
  /** Marks the "most transparent" option of a role. Used by the balance report only, never shown. */
  transparent?: boolean;
  results: Record<string, { role: Vec; public: Vec }>;
}

export interface RoleModel {
  id: string;
  /** The two measures of this institution's own result. */
  measures: [string, string];
  /** Weight this role, when played by the computer, gives the public result next to its own. */
  w: number;
  /** How much the public gains when this role is well informed. Used to judge who to share with. */
  leverage: number;
  /** Chance that the first state is true, given the role's own items, for each actual state. */
  belief: Record<string, number>;
  items: ItemModel[];
  options: OptionModel[];
  /** What the other roles expect this role to do, per state. Each row sums to 1. */
  tendencies: Record<string, Vec>;
}

export interface InteractionModel {
  id: string;
  pair: [string, string];
  /** "needs-both": the pair only works together. "clash": the pair works against itself. */
  kind: "needs-both" | "clash";
  /** Roles whose own sentence is dropped from the written account when this interaction is told. */
  covers?: string[];
  effects: Record<string, { public: Vec; role?: Record<string, Vec> }>;
}

export interface ScenarioModel {
  /** Exactly two states. Beliefs and `says` values are chances of the first one. */
  states: { id: string; probability: number }[];
  publicMeasures: string[];
  temperature: { choice: number; share: number };
  /** A difference in public total at least this large counts as "clearly" better or worse. */
  clearMargin: number;
  /** Lower bounds of result levels 1 to 4 (level 0 is anything below the first). */
  levels: { public: number[]; role: Record<string, number[]> };
  narrative: { order: string[]; maxInteractionLines: number };
  roles: RoleModel[];
  interactions: InteractionModel[];
}

export interface RoleText {
  name: string;
  /** The name as it reads inside a sentence ("the Regulator"). */
  nameIn: string;
  brief: string;
  /** Locked-card line: what kind of thing this role knows. */
  knows: string;
  predict: string;
  measures: Record<string, string>;
  /** Five levels, worst first. */
  levels: string[];
}

export interface ScenarioText {
  title: string;
  category: string;
  briefing: string;
  stakes: string;
  truth: Record<string, string>;
  roles: Record<string, RoleText>;
  /** Each item as its holder reads it ("Your detector..."), with what sharing it costs, per state. */
  items: Record<string, Record<string, { text: string; cost: string }>>;
  /** Each item as another role reads it ("The platform's detector..."), per state. */
  told: Record<string, Record<string, string>>;
  options: Record<string, { label: string; detail: string; tension: string; after: Record<string, string> }>;
  interactions: Record<string, { label: string; after: Record<string, string> }>;
  publicMeasures: Record<string, string>;
  /** Five levels, worst first. */
  publicLevels: string[];
  after: { opening: Record<string, string>; closing: { bad: string; mixed: string; good: string } };
  discussion: string[];
}

export interface ScenarioFile {
  id: string;
  version: 2;
  icon: string;
  model: ScenarioModel;
  text: ScenarioText;
}

export interface Share {
  from: string;
  item: string;
  to: string;
}

export interface GameInput {
  state: string;
  seed: number;
  humanRole: string;
  humanShare: { item: string; to: string } | null;
  humanChoice: string;
  /** Optional: what the player predicted for each other role. */
  predictions?: Record<string, string | null>;
}

export interface Outcome {
  choices: Record<string, string>;
  /** Ids of the interactions that fired, in file order. */
  interactions: string[];
  public: Vec;
  publicTotal: number;
  /** 0 (worst) to 4 (best). */
  publicLevel: number;
  roles: Record<string, { result: Vec; total: number; level: number }>;
}

export interface GameResult extends Outcome {
  state: string;
  seed: number;
  humanRole: string;
  shares: Share[];
  /** Each role's chance that the first state is true, before and after sharing. */
  beliefs: Record<string, { before: number; after: number }>;
  predictionsMade: number;
  predictionsRight: number;
  /** The same game with all sharing removed. */
  noShare: Outcome & { changed: string[]; differs: boolean };
}
