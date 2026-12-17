/** Version 2 engine: rules, per-seat views, text joining and the scenario validator. No React. */
export * from "./types";
export { play, decideShares, decideChoices, outcomeOf, beliefAfter, beliefFromItems, optionUtilities, shareUtilities, levelFor, roleOf, findItem, optionOwner } from "./engine";
export { viewFor } from "./view";
export type { SeatView, ViewStage } from "./view";
export { localize, accountAfter, resultsInWords, toldInteractions, broadOutcome } from "./narrative";
export { validateScenarioV2, validateStringsV2 } from "./validate";
