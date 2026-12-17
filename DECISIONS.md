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

### Step 4: remove what is not used

Each item was checked before removal:
- `tailwindcss`, `postcss`, `autoprefixer`, `tailwind.config.js`, `postcss.config.js`:
  `src/index.css` has no `@tailwind` directives and no source file uses a Tailwind class or
  imports these packages. With them gone, Vite no longer runs PostCSS. The built CSS file is
  byte-identical to `main` (same file, same hash).
- `lucide-react`: never imported. Its `optimizeDeps.exclude` entry in `vite.config.ts` went too.
- `scripts/migrate-scenarios.mjs`: the one-time flat-to-folder migration. The validator's
  legacy-layout error pointed to it; that message now says to move each file into
  `src/scenarios/<slug>/scenario.json`. The README line about it is gone.
- Locale key `govGame.aiGenerated` (EN "AI-GENERATED", FR "GÉNÉRÉ PAR IA"): no direct use and no
  key built from a `govGame.` template string. Removed from both files. Other unused keys left
  alone, as the brief says.

README: clone address now `https://github.com/Kindify/AISimulation.git`; "Built by" names
M. Janes (from the licence line) with a `TODO(Matt)` for the contact link; tech stack line
updated (TypeScript, i18next, engine and Vitest, no backend); Scripts section lists `npm test`
and `npm run balance`. The README had no "6 crisis scenarios" mention. The home page string
"6 crisis scenarios" (EN and FR) is untouched, as the brief says.

Not removed, for a later round: `jsdom` (a dev dependency since before this round, now unused:
the snapshot test runs in Node).

Checks before the final commit:
- `npm run build`: passes with the same four validator warnings and Vite's chunk-size notice.
  The Browserslist "caniuse-lite is outdated" notice is gone: it came from autoprefixer.
- `npm test`: 2 files, 10 tests pass.
- `npm run balance`: totals as expected (see Step 3).
- `dist/`: same five files as `main` (`index.html`, one CSS, one JS, favicon, OG image).
  `index.html` differs only in the JS file's hash. CSS byte-identical. JS bundle 570,770 bytes
  on `main` (Vite reports 565.98 kB, 170.68 kB gzip) and 570,448 bytes on the branch
  (565.67 kB, 170.53 kB gzip): 322 bytes smaller.
- Play-through, driven in Chrome with identical clicks against `main`'s production build and
  this branch's production build (both with `?review=1`) and the branch's dev server, comparing
  the full page text at every screen: Pacing Problem to the debrief (rigour, speed, balanced,
  rigour); Quick Play to the outcome (random choice pinned with a seeded `Math.random`); The
  Invisible Epidemic in English through outcome, counterfactuals, revealed intel and debrief
  (B, "The Imperfect Coalition"); The Synthetic Candidate in French (`?lang=fr`) through to the
  debrief (A, « L'écosystème aligné »). Every screen's text was identical to `main`. No console
  errors. Two differences seen that are not from this round: the dev server always shows the
  EN/FR toggle (production shows it only with `?review=1`), and in dev, React StrictMode runs
  Quick Play's random pick twice, so the same seed lands on a different crisis than in
  production.
