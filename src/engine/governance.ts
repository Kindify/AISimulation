/**
 * Governance Game rules (Epistemic Commons and Quick Play).
 *
 * Pure functions only: no React, no browser APIs, no i18n. The screens and the
 * balance report call these, so there is exactly one copy of each rule.
 *
 * Behaviour is pinned by tests/outcomes.snapshot.test.ts. Known scoring quirks
 * (for example, one synergy plus one conflict grading as F) are deliberate for
 * now and must not change without a brief that says so.
 */
import type { Scenario, Role, Option, Interaction, MetricKey } from "../scenarios/types";

export type Decisions = Record<string, string>;
export type TriggeredInteraction = Interaction & { _idx: number };

export interface Outcome {
  scores: Record<string, number>;
  triggeredInteractions: TriggeredInteraction[];
  chosenOptions: Record<string, Option>;
  coordinationGrade: string;
  coordinationDesc: string;
}

export const METRIC_KEYS: MetricKey[] = ["integrity", "trust", "legitimacy", "rights"];

/** Each metric is clamped to this range after interactions are applied. */
export const SCORE_CLAMP = 30;

/**
 * Grade table: grade value (as a string, in half steps) to letter grade and its
 * English description. The description is the fallback for `grades.<letter>`.
 */
export const GRADE_TABLE: Record<string, [string, string]> = {
  "4": ["A", "Exceptional coordination. Institutional actors reinforced each other and collective impact was strongly positive."],
  "3.5": ["A-", "Strong coordination with good outcomes. Minor gaps but overall highly effective."],
  "3": ["B", "Positive coordination. More synergies than conflicts, though some damage accumulated."],
  "2.5": ["B-", "Moderate coordination. Positive intent but mixed collective outcomes."],
  "2": ["C", "Isolated action. Each institution acted independently — outcomes reflect individual choices, not coordination."],
  "1.5": ["C-", "Weak coordination with negative drift. Independent action produced poor collective results."],
  "1": ["D", "Poor coordination. Actions mostly worked against each other."],
  "0.5": ["D-", "Very poor coordination. Significant institutional conflicts with damaging outcomes."],
  "0": ["F", "Coordination failure. Actions actively undermined each other with severe consequences."]
};

/** Letter grade to numeric value, used to average grades across scenarios. */
export const GRADE_VALUE: Record<string, number> = { A: 4, "A-": 3.5, B: 3, "B-": 2.5, C: 2, "C-": 1.5, D: 1, "D-": 0.5, F: 0 };

export function totalScore(scores: Record<string, number>): number {
  return Object.values(scores).reduce((a, b) => a + b, 0);
}

export function computeOutcome(crisis: Scenario, decisions: Decisions): Outcome {
  const scores: Record<string, number> = { integrity: 0, trust: 0, legitimacy: 0, rights: 0 };
  const chosenOptions: Record<string, Option> = {};
  const triggeredInteractions: TriggeredInteraction[] = [];
  for (const roleId of Object.keys(decisions)) {
    const optionId = decisions[roleId];
    const opts = crisis.options[roleId];
    const opt = opts?.find(o => o.id === optionId);
    if (opt) {
      chosenOptions[roleId] = opt;
      for (const k of Object.keys(scores)) scores[k] += (opt.scores[k as keyof typeof opt.scores] || 0);
    }
  }
  const chosenIds = Object.values(decisions);
  for (let interIdx = 0; interIdx < (crisis.interactions || []).length; interIdx++) {
    const interaction = crisis.interactions[interIdx];
    if (chosenIds.includes(interaction.pair[0]) && chosenIds.includes(interaction.pair[1])) {
      triggeredInteractions.push({ ...interaction, _idx: interIdx });
      for (const k of Object.keys(scores)) scores[k] += (interaction.mod[k as keyof typeof interaction.mod] || 0);
    }
  }
  const synergies = triggeredInteractions.filter(i => i.type === "synergy").length;
  const conflicts = triggeredInteractions.filter(i => i.type === "conflict").length;
  for (const k of Object.keys(scores)) scores[k] = Math.max(-SCORE_CLAMP, Math.min(SCORE_CLAMP, scores[k]));
  const total = totalScore(scores);

  // Base grade from interactions
  let baseGradeVal: number;
  if (synergies >= 2 && conflicts === 0) baseGradeVal = 4; // A
  else if (synergies > conflicts) baseGradeVal = 3; // B
  else if (synergies === 0 && conflicts === 0) baseGradeVal = 2; // C
  else if (conflicts > synergies && synergies > 0) baseGradeVal = 1; // D
  else baseGradeVal = 0; // F (includes ties: equal synergies and conflicts, more than zero)

  // Score modifier: strong positive scores bump up, strong negative bump down
  if (total >= 20) baseGradeVal = Math.min(4, baseGradeVal + 1);
  else if (total >= 10) baseGradeVal = Math.min(4, baseGradeVal + 0.5);
  else if (total <= -20) baseGradeVal = Math.max(0, baseGradeVal - 1);
  else if (total <= -10) baseGradeVal = Math.max(0, baseGradeVal - 0.5);

  const gradeKey = String(Math.round(baseGradeVal * 2) / 2);
  const [coordinationGrade, coordinationDesc] = GRADE_TABLE[gradeKey] || GRADE_TABLE["2"];
  return { scores, triggeredInteractions, chosenOptions, coordinationGrade, coordinationDesc };
}

export interface Counterfactual {
  roleId: string;
  roleName: string;
  roleIcon: string;
  roleColor: string;
  fromOptId: string;
  toOptId: string;
  fromLabel: string | undefined;
  toLabel: string;
  diff: number;
  newGrade: string;
  newInteractions: TriggeredInteraction[];
}

/** Up to three single-role changes that would have raised the total score by 5 or more, best first. */
export function computeCounterfactuals(crisis: Scenario, roles: Role[], decisions: Decisions, currentOutcome: Outcome): Counterfactual[] {
  const counterfactuals: Counterfactual[] = [];
  for (const roleId of Object.keys(decisions)) {
    const opts = crisis.options[roleId];
    const currentOptId = decisions[roleId];
    for (const opt of opts) {
      if (opt.id === currentOptId) continue;
      const altDecisions = { ...decisions, [roleId]: opt.id };
      const altOutcome = computeOutcome(crisis, altDecisions);
      const totalCurrent = totalScore(currentOutcome.scores);
      const totalAlt = totalScore(altOutcome.scores);
      const diff = totalAlt - totalCurrent;
      // Only show improvements (positive diff) — "what could have gone better"
      if (diff >= 5) {
        const role = roles.find(r => r.id === roleId);
        counterfactuals.push({
          roleId,
          roleName: role!.name,
          roleIcon: role!.icon,
          roleColor: role!.color,
          fromOptId: currentOptId,
          toOptId: opt.id,
          fromLabel: currentOutcome.chosenOptions[roleId]?.label,
          toLabel: opt.label,
          diff,
          newGrade: altOutcome.coordinationGrade,
          newInteractions: altOutcome.triggeredInteractions
        });
      }
    }
  }
  counterfactuals.sort((a, b) => b.diff - a.diff);
  return counterfactuals.slice(0, 3);
}

/** Overall grade across played scenarios: the average grade value, rounded to the nearest half step. No grades counts as C. */
export function overallGrade(grades: string[]): string {
  const avgGradeVal = grades.length > 0 ? grades.reduce((s, g) => s + (GRADE_VALUE[g] ?? 2), 0) / grades.length : 2;
  return avgGradeVal >= 3.75 ? "A" : avgGradeVal >= 3.25 ? "A-" : avgGradeVal >= 2.75 ? "B" : avgGradeVal >= 2.25 ? "B-" : avgGradeVal >= 1.75 ? "C" : avgGradeVal >= 1.25 ? "C-" : avgGradeVal >= 0.75 ? "D" : avgGradeVal >= 0.25 ? "D-" : "F";
}

export type CommonsArchetypeKey = "aligned" | "imperfect" | "fog" | "fragmentation";

/** English name and description; the fallbacks for `archetypes.<key>.name` and `.desc`. */
export const COMMONS_ARCHETYPES: Record<CommonsArchetypeKey, { name: string; desc: string }> = {
  aligned: { name: "The Aligned Ecosystem", desc: "Your institutions found ways to reinforce each other. This is the aspiration of multi-stakeholder governance — achieved in practice by very few systems. The key factor wasn't any single actor's wisdom, but the communication architecture between them." },
  imperfect: { name: "The Imperfect Coalition", desc: "More synergies than conflicts, but gaps remain. This mirrors most successful real-world governance — functional but fragile, with success depending on informal relationships rather than structural design." },
  fog: { name: "The Fog of Governance", desc: "Actions occurred in parallel but didn't compose. Each institution did something reasonable in isolation, but the collective effect was incoherent. This is the default state of AI governance today." },
  fragmentation: { name: "The Institutional Fragmentation", desc: "Your institutions actively undermined each other. Actions that made sense from one perspective created cascading problems from another — precisely the failure mode that asymmetric information produces under time pressure." },
};

/** Archetype for an overall grade: A and A- aligned, B and B- imperfect, C and C- fog, otherwise fragmentation. */
export function commonsArchetype(grade: string): CommonsArchetypeKey {
  if (grade === "A" || grade === "A-") return "aligned";
  if (grade === "B" || grade === "B-") return "imperfect";
  if (grade === "C" || grade === "C-") return "fog";
  return "fragmentation";
}
