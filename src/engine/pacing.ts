/**
 * Pacing Problem rules.
 *
 * Pure functions only: no React, no browser APIs, no i18n. PacingProblem.tsx
 * and the balance report call these. Behaviour is pinned by
 * tests/outcomes.snapshot.test.ts.
 */

export interface PacingState {
  bandwidth: number;
  credibility: number;
  captureRisk: number;
  obsolescenceRisk: number;
  publicTrust: number;
}

/** The parts of an event outcome the rules read. */
export interface PacingEffect {
  credibility: number;
  capture: number;
  obsolescence: number;
  publicTrust: number;
}

/** The parts of an event the rules read. */
export interface PacingRuleEvent {
  bandwidthCost: number;
  speedOutcome: PacingEffect;
  balancedOutcome: PacingEffect;
  rigourOutcome: PacingEffect;
}

export type PacingBias = "speed" | "balanced" | "rigour";
export type PacingOutcomeKey = "speedOutcome" | "balancedOutcome" | "rigourOutcome";

export const PACING_BIASES: PacingBias[] = ["speed", "balanced", "rigour"];

export const INITIAL_PACING_STATE: PacingState = {
  bandwidth: 100, credibility: 60, captureRisk: 15, obsolescenceRisk: 15, publicTrust: 65,
};

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Slider position (0 to 100) to choice: below 35 is speed, above 65 is rigour, otherwise balanced. */
export function biasForSlider(sliderValue: number): PacingBias {
  return sliderValue < 35 ? "speed" : sliderValue > 65 ? "rigour" : "balanced";
}

export function outcomeKey(bias: PacingBias): PacingOutcomeKey {
  return bias === "speed" ? "speedOutcome" : bias === "rigour" ? "rigourOutcome" : "balancedOutcome";
}

/** Apply one decision: spend the event's bandwidth and add the chosen outcome's effects, each value clamped to 0..100. */
export function stepPacing(state: PacingState, event: PacingRuleEvent, bias: PacingBias): PacingState {
  const outcome = event[outcomeKey(bias)];
  return {
    bandwidth: clamp(state.bandwidth - event.bandwidthCost, 0, 100),
    credibility: clamp(state.credibility + outcome.credibility, 0, 100),
    captureRisk: clamp(state.captureRisk + outcome.capture, 0, 100),
    obsolescenceRisk: clamp(state.obsolescenceRisk + outcome.obsolescence, 0, 100),
    publicTrust: clamp(state.publicTrust + outcome.publicTrust, 0, 100),
  };
}

/** The game ends at once when bandwidth runs out, either risk reaches 90, or public trust falls to 5. */
export function isPacingGameOver(state: PacingState): boolean {
  return state.bandwidth <= 0 || state.captureRisk >= 90 || state.obsolescenceRisk >= 90 || state.publicTrust <= 5;
}

export type PacingArchetypeKey = "captured" | "museum" | "discredited" | "adaptive" | "muddling";

/** English name and description; the fallbacks for `pacing.archetypes.<key>.name` and `.desc`. */
export const PACING_ARCHETYPES: Record<PacingArchetypeKey, { name: string; desc: string }> = {
  captured: { name: "The Captured Regulator", desc: "Your institution became an extension of the industries it was meant to oversee. Speed without sufficient safeguards eroded independence. This mirrors real patterns seen in financial regulation pre-2008 and telecom oversight in the 1990s." },
  museum: { name: "The Museum Piece", desc: "Your institution produced excellent analysis that arrived too late to matter. By the time your frameworks were published, the technology had moved on. This is the trajectory of many international standards bodies confronting rapid technological change." },
  discredited: { name: "The Discredited Authority", desc: "Your institution lost the public mandate needed to govern effectively. Without democratic legitimacy, even good policy can't be implemented. This reflects the challenge facing institutions like the WHO during contested crises." },
  adaptive: { name: "The Adaptive Institution", desc: "You managed the impossible balance — maintaining enough speed to stay relevant while preserving enough rigour to stay credible. This is rare in practice, but institutions like DARPA and certain central banks have achieved it in narrow domains." },
  muddling: { name: "The Muddling Through", desc: "You avoided catastrophic failure but accumulated damage on all fronts. This is the most common real-world outcome — institutions that survive but gradually lose effectiveness. Reform becomes harder the longer this state persists." },
};

/** Archetype rule, checked in order: captured, museum, discredited, adaptive, otherwise muddling. */
export function pacingArchetype(state: PacingState): PacingArchetypeKey {
  if (state.captureRisk >= 60) return "captured";
  if (state.obsolescenceRisk >= 60) return "museum";
  if (state.publicTrust <= 25) return "discredited";
  if (state.credibility >= 50 && state.captureRisk < 40 && state.obsolescenceRisk < 40) return "adaptive";
  return "muddling";
}

/** Play a whole path of choices from the start, stopping as soon as the game is over. */
export function playPacingPath(events: PacingRuleEvent[], path: PacingBias[]) {
  let state = INITIAL_PACING_STATE;
  let played = 0;
  for (let i = 0; i < events.length; i++) {
    state = stepPacing(state, events[i], path[i]);
    played++;
    if (isPacingGameOver(state)) break;
  }
  return { final: state, archetype: pacingArchetype(state), endedEarly: played < events.length };
}
