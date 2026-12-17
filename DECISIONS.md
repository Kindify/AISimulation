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
