# Decisions and progress log

One section per brief, one subsection per step. Newest round at the bottom.

## Foundation

Brief: `BRIEF-foundation.md`. Branch: `foundation`. The one rule for this round: nothing a player
sees changes, and no outcome changes.

Baseline on `main` (5ef7a56) before any change: `npm run build` passes with four scenario
validator warnings (`export-control-precedent` and `sovereign-dna-mandate`: reviewed more than 90
days ago, no `meta.sources`), plus Vite's chunk-size notice and a Browserslist "caniuse-lite is
outdated" notice. JS bundle 565.98 kB (170.68 kB gzip).

### Step 1: house rules

- Committed `CLAUDE.md` (working rules) and `BRIEF-foundation.md` on `foundation`.
- Created this file.
- Deleted `.bolt/` (Bolt template config and its system prompt). Nothing in the build reads it.

### Step 2: pin today's behaviour, then move the engine

Built:
- Vitest 3.2 (`npm test` runs `vitest run`). Version 3 because it supports the project's Vite 5;
  Vitest 4 and later need Vite 6 or newer. Its config is in `vitest.config.ts`, separate from
  `vite.config.ts`, so the production build config is untouched.
- `tests/outcomes.snapshot.test.ts`, committed with its snapshots *before* any rule code moved
  (commit "Foundation step 2a"):
  - `tests/__snapshots__/governance-outcomes.jsonl`: 648 records (8 scenarios x 81
    combinations), each with grade, the four clamped scores and the triggered interaction
    indexes.
  - `tests/__snapshots__/pacing-outcomes.jsonl`: 81 paths, each with the final five values,
    the archetype key and whether the game ended early.
- `src/engine/governance.ts`: `computeOutcome`, `computeCounterfactuals`, `GRADE_TABLE`,
  `GRADE_VALUE`, `overallGrade`, `commonsArchetype` and the archetype names and descriptions.
- `src/engine/pacing.ts`: `INITIAL_PACING_STATE`, `biasForSlider`, `stepPacing`,
  `isPacingGameOver`, `pacingArchetype`, the archetype names and descriptions, and
  `playPacingPath` for whole paths (used by tests and the balance report).
- `EpistemicCommons.tsx`, `QuickPlay.tsx` and `PacingProblem.tsx` import from the engine. Their
  own copies are gone. Grade and archetype colours stay in the screens: they are presentation.
- `tests/engine.test.ts`: overall-grade rounding, archetype groupings, slider thresholds, the
  game-over test, and a check that `src/engine/` imports no React, i18n or browser API.

Decisions:
- How the Pacing Problem was pinned: its rules were inline in React state updates, with nothing
  to import, so the pre-move snapshot came from a line-for-line transcription in the test. After
  the move the test calls `src/engine/pacing.ts` and matches the same snapshot. The Governance
  Game snapshot called the real `computeOutcome` from `EpistemicCommons.tsx` before the move and
  the engine's after it.
- The snapshot test now runs in Node with no DOM. Before the move it needed jsdom, because
  importing `EpistemicCommons.tsx` loads `i18n.ts`, which reads `window`.
- **Known mismatch, now resolved, analytics only.** The `commons_debrief` analytics event used
  its own archetype rule: A to Aligned, B to Imperfect, C to Fog, and everything else, including
  A-, B- and C-, to "The Institutional Fragmentation". The debrief screen groups A- with A, B-
  with B and C- with C. The event now uses the engine's rule, which is the screen's rule, so
  nothing on screen changes. **Analytics values change:** from this release, `commons_debrief`
  events with overall grade A-, B- or C- report "The Aligned Ecosystem", "The Imperfect
  Coalition" or "The Fog of Governance" instead of "The Institutional Fragmentation". Any
  analysis across the change must allow for it. The share text and the feedback form already
  used the screen's rule and are unchanged.

Numbers:
- Snapshot totals, checked against `balance-check.py`: grades A 155, A- 5, B 80, B- 86, C 81,
  C- 11, D 33, D- 26, F 171; 257 of 648 with no interaction.
- Pacing: adaptive 40, muddling 36, museum 5, captured 0, discredited 0. No path ends early:
  the four events cost 95 bandwidth in total, and no path pushes a risk to 90 or trust to 5.
- `npm test`: 10 tests pass. `npm run build`: same four validator warnings.

### Step 3: balance report

Built:
- `scripts/balance-report.mjs`, run by `npm run balance` through `vite-node`. It reads the
  scenario JSON and `src/pacing/events.json` from disk and calls `computeOutcome`, `totalScore`
  and `playPacingPath` from `src/engine/`. It re-implements no rule. It only reports and exits 0.
- Per scenario: grade counts, combinations with no interaction, ties, each role's most frequent
  best reply with its stance and count out of 27, and the best and worst combinations with
  their total score. Then one totals line, then the Pacing Problem archetype counts.

Decisions:
- Tie-breaks copy `balance-check.py` so the numbers line up exactly: a best reply with equal
  totals goes to the larger option id; the best combination is the first with the highest
  total, the worst the last with the lowest. The reference script's extra lines
  (never-triggerable and same-role interaction pairs) are left out because the brief does not
  list them.

Numbers (all match `balance-check.py`, per scenario and in total):
- TOTAL: no interaction 257 of 648; grades A 155, A- 5, B 80, B- 86, C 81, C- 11, D 33,
  D- 26, F 171; 38 ties.
- Pacing: adaptive 40, muddling 36, museum 5, captured 0, discredited 0; ended early 0.
- Reported, not acted on: in 22 of 32 role slots one option is the best reply against all 27
  combinations of the others, and 29 of the 32 most frequent best replies are "transparent"
  (the other 3 are journalist "cautious" options).
  In `the_void` the best combination uses `reg_register` (cautious), not the regulator's most
  frequent best reply `reg_downstream`.
