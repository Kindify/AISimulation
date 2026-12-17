# Working rules for the AI Governance Simulation

Standing rules for every Claude Code session in this repository. A brief (`BRIEF-*.md`) adds to
these; where the two differ, the brief for the current round wins.

## What this is

A bilingual (English and Canadian French) AI governance simulation, live at
https://strategy.mobilis.studio. React 18, TypeScript, Vite, static site on Netlify, which builds
`main` automatically with `npm run build`. No backend. Scenario content is hand-written JSON in
`src/scenarios/<slug>/` (`scenario.json` English source, `fr.json` French overlay).

Owner: Matt. He designs and playtests. Claude in chat writes briefs and reviews. Claude Code
builds. Merging to `main` is always Matt's decision, because a merge goes live within minutes.

## Files and commands

- Use the file write and edit tools for every file. Never create or change a file with a shell
  heredoc, `echo >`, `cat >>`, `sed -i` or a script. (A heredoc that only feeds a git commit
  message is fine.)
- Join dependent shell commands with `&&`, never with `;`.
- Never end a turn while a command is still running. Run checks in the foreground and wait.
- The package manager is npm. Do not switch to pnpm or yarn.

## Git

- Never commit on `main`. Work on the branch the brief names.
- Commit and push after each step.
- Never force-push, delete a remote branch or tag, or rewrite pushed history without asking.
- Merge to `main` and tag only when Matt asks.
- End commit messages with the Co-Authored-By line given for the session.

## Before committing a step

- `npm run build` passes (it runs the scenario validator, the typecheck and the Vite build).
- `npm test` passes (once tests exist).
- `npm run balance` runs without crashing (once it exists). Report its numbers; do not tune
  content to them unless the brief says so.

## Product text

- Every player-facing string exists in English and French. French is Canadian (Québec) French,
  a requirement, not a nice-to-have: "pointage", "incitatifs", French spacing before `:`, `?`,
  `!` and `;`, guillemets « ».
- No em dashes in any player-facing text, in either language. Use a colon, a comma, or two
  sentences.
- No real people, companies, products or agencies by name in scenario content. Countries and
  generic institutions ("the legislature", "a national AI safety institute") are fine.
- Plain words. Short sentences.

## Progress log

- `DECISIONS.md` at the repo root is the progress log. One `## <round name>` section per brief,
  with a `### Step N` subsection per step: what was built, decisions taken and why, numbers from
  any runs, anything left undone. Write each step's subsection before committing that step.

## When to stop

Stop only for failing checks you cannot fix, design decisions that need an answer, or actions
that are blocked. When a brief's "Done when" is met, say how to try it, give a summary Matt can
paste back to Claude in chat, and stop.
