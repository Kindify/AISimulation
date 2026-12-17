# Brief: foundation round (no visible change)

Branch: `foundation`, from `main`. Suggested model: Opus 5.5. Expected time: 2 to 4 hours.

## Goal

Get the repository ready for real design work, without changing anything a player sees or any
score the game produces. After this round the scoring rules live in one tested module, a
balance report exists, and the leftovers from Bolt are gone.

## The one rule

**Nothing a player sees changes, and no outcome changes.** Same screens, same text, same
grades for the same choices. Known scoring bugs (for example, one synergy plus one conflict
grading as F) stay exactly as they are in this round. They are fixed later, on purpose.

## Step 1: house rules

1. Commit `CLAUDE.md` (supplied) at the repo root.
2. Create `DECISIONS.md` with a `## Foundation` section.
3. Delete the `.bolt/` folder.

## Step 2: pin today's behaviour, then move the engine

Order matters. Pin first, move second.

1. Add Vitest (`npm test` runs it once and exits).
2. **Before moving any code**, write a test that records today's results: for every scenario,
   every one of the 81 decision combinations, store grade, the four clamped scores and the list
   of triggered interaction indexes. 648 records, in a snapshot file committed to the repo. Do
   the same for the Pacing Problem: all 81 paths (speed, balanced or rigour for each of four
   events), storing the final five values, the archetype and whether the game ended early.
3. Move the game rules into `src/engine/`, with no React and no browser APIs:
   - `governance.ts`: `computeOutcome`, `computeCounterfactuals`, the grade table, the
     grade-to-value map, the overall-grade and archetype rules. One copy of each.
   - `pacing.ts`: the step function for one decision, the game-over test, the archetype rule.
4. Make `EpistemicCommons.tsx`, `QuickPlay.tsx` and `PacingProblem.tsx` import from the engine
   and delete their own copies.
5. The snapshot test from item 2 must pass unchanged after the move.

One known mismatch to keep, and write down in `DECISIONS.md`: the analytics event
`commons_debrief` names the archetype with different rules from the debrief screen (A-, B- and
C- become "The Institutional Fragmentation"). Make the event use the engine's rule only if that
does not change what the screen shows, and record that the analytics values change.

## Step 3: balance report

Add `scripts/balance-report.mjs`, run by `npm run balance`. It reads the
scenario JSON and calls the engine from `src/engine/`. It must not re-implement the rules (use
`vite-node`, already a dev dependency, to run TypeScript). `balance-check.py` (supplied, for reference only, do not commit it)
shows the numbers wanted. For each scenario print:

- grade counts across the 81 combinations;
- how many combinations trigger no interaction;
- how many are ties (equal synergies and conflicts, more than zero);
- for each role, its most frequent best reply (highest total score against each of the 27
  combinations of the other roles) and in how many of 27 it is best, with its stance;
- the best and worst combinations.

Then one line of totals. It only reports. It never fails the build in this round.

Expected totals today, as a check that the port is right: 257 of 648 with no interaction; grades
A 155, A- 5, B 80, B- 86, C 81, C- 11, D 33, D- 26, F 171; 38 ties.

For the Pacing Problem print the archetype counts across 81 paths. Expected: adaptive 40,
muddling 36, museum 5, captured 0, discredited 0.

## Step 4: remove what is not used

Remove only after checking each is unused: `tailwindcss`, `postcss`, `autoprefixer`,
`lucide-react`, `tailwind.config.js`, `postcss.config.js`, `scripts/migrate-scenarios.mjs`, the
locale key `govGame.aiGenerated`. Leave other unused locale keys alone (some are built from
template strings). Fix the README: the clone address, the "Built by" placeholders (leave a
`TODO(Matt)` rather than inventing contact details), the "6 crisis scenarios" mention if any,
and the tech stack line.

Do not touch the home page string "6 crisis scenarios". It is visible text; it is fixed in a
later round.

## Checks before the final commit

- `npm run build` passes with the same four warnings as before and no new ones.
- `npm test` passes.
- `npm run balance` prints the expected totals above.
- Build `main` and the branch, and compare `dist/index.html` and the list of files in `dist/`.
  The JS bundle will differ; report its size before and after.
- Open the dev server and play one Governance Game scenario, one Quick Play and the Pacing
  Problem to the end in English, and one Governance Game scenario in French
  (`?lang=fr`). Report anything that looks different from `main`.

## Done when

All four steps are committed and pushed on `foundation`, the checks pass, and `DECISIONS.md`
has the section. Do not merge. Stop and give a summary Matt can paste back: commits, test
count, the balance totals, bundle size before and after, the list of removed files and
dependencies, and anything surprising.
