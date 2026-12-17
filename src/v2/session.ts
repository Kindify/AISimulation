/**
 * One game in progress: what the player has picked so far, and the language's
 * scenario and screen strings. The rules live in src/engine/v2/.
 */
import { localize } from "../engine/v2";
import type { ScenarioFile, ScenarioText } from "../engine/v2";
import source from "../scenarios-v2/synthetic-candidate/scenario.json";
import sourceFr from "../scenarios-v2/synthetic-candidate/fr.json";
import en from "./strings/en.json";
import fr from "./strings/fr.json";
import type { Strings } from "./text";

const english = source as unknown as ScenarioFile;
/** French spacing that cannot wrap: a "?", "%" or "»" never starts a line on its own. The files keep plain spaces. */
function keepTogether<T>(tree: T): T {
  return JSON.parse(JSON.stringify(tree), (_, v) =>
    typeof v === "string" ? v.replace(/ (?=[:;?!%»])/g, "\u00a0").replace(/« /g, "«\u00a0") : v);
}

const french = localize(english, keepTogether(sourceFr) as unknown as ScenarioText);
const frenchStrings = keepTogether(fr);

export function contentFor(lang: string): { file: ScenarioFile; s: Strings } {
  return lang === "fr" ? { file: french, s: frenchStrings } : { file: english, s: en };
}

export const STEPS = ["briefing", "intel", "share", "shared", "predict", "commit", "reveal", "talk"] as const;
export type Step = (typeof STEPS)[number];

export interface Game {
  seed: number;
  /** The hidden fact. Never shown, logged or sent before the reveal. */
  state: string;
  role: string;
  share: { item: string; to: string } | null;
  predictions: Record<string, string>;
  choice: string | null;
}

/** Deal a new game: a seed for the computer roles, and the hidden state by its odds. */
export function newGame(role: string): Game {
  const [first, second] = english.model.states;
  return {
    seed: Math.floor(Math.random() * 2 ** 31),
    state: Math.random() < first.probability ? first.id : second.id,
    role,
    share: null,
    predictions: {},
    choice: null,
  };
}

/** What every screen is given. */
export interface ScreenProps {
  file: ScenarioFile;
  s: Strings;
  game: Game;
}
