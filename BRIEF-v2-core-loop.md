# Brief: version 2 core loop, on one scenario

Branch: `v2-core-loop`, from `main` after the foundation round is merged.
Two runs: step 1 is a proposal (Fable 5.2, 2 to 3 hours) and stops. Step 2 is the build
(Opus 5.5, fresh session, 8 to 12 hours), after Matt's approval.

Lines marked **(Guess)** must be confirmed or corrected in the proposal. Lines marked
**(Owner)** are Matt's choices; list each with its default.

## Why

The review of 17 December 2026 found that the Governance Game is not yet a coordination game:

- most roles have one option that is best whatever the others do;
- a role's private intelligence changes no number, so it is flavour;
- all four roles share one score, so there is no pull between an institution's interest and
  the public's;
- one person plays all four seats, so nothing is hidden from anyone;
- the result is a letter grade and four bars, where expert testers asked for narrative.

Version 2 changes the loop so that the concepts are felt in play: asymmetric information,
anticipating other actors, the cost of sharing, and the gap between a good decision for one
institution and a good outcome for everyone.

## Scope

- One scenario only: The Synthetic Candidate, rebuilt as `synthetic-candidate-v2`.
- Solo play: the player takes one role. The computer plays the other three.
- The existing Governance Game, Quick Play and Pacing Problem are not changed in any way.
- Version 2 is reached from its own entry (see "Where it lives"). It can be merged without
  replacing anything.
- English and Canadian French from the first commit.

Out of scope: other scenarios, online play, role links, the Pacing Problem, accounts, any
backend, fixing bugs in the version 1 game.

## The loop

One game is one crisis, about 8 to 10 minutes **(Guess)**.

1. **Pick a role.** Regulator, Platform, Journalist or AI Lab. A "surprise me" button too.
2. **Public briefing.** As today.
3. **Your private intelligence.** Only your role's. The other three roles show as locked cards:
   name, one line on what kind of thing they know ("knows how the video spreads"), nothing more.
4. **Share or stay quiet.** You may share one of your intelligence items with one other role, or
   share nothing. Each item shows what sharing it costs your institution, in words ("your
   lawyers warn this is an admission"). The computer roles decide the same way at the same
   time. Then you see what was shared with you, if anything.
5. **Predict.** For each other role: "What will they do?" Three options each, one tap each.
   A "skip" link exists but is small.
6. **Commit.** Choose your option. Each still shows its tension line.
7. **The reveal.** In this order, one screen each or one scrolling page **(Owner: default one
   scrolling page with sections that open in turn)**:
   - what each role knew, side by side, with what was shared marked;
   - what each role chose, next to what you predicted ("you read 2 of 3 right");
   - the truth ("The video was synthetic.");
   - **72 hours later**: a short written account of what happened, built from the choices;
   - **two results in words**: how your institution came out, and how the public came out;
   - **if nobody had shared**: the same game replayed by the engine with all sharing removed,
     shown as one sentence and the changed outcome. Shown only when it differs.
8. **Talk about it.** Two or three discussion questions for this scenario.
9. Play again as another role, or back.

Numbers are behind a "Show the numbers" button at the end of the reveal. No letter grade and
no stance badges anywhere in version 2.

## The model underneath

### Hidden state

Each game draws one hidden fact. For this scenario: the video is **synthetic** (80%) or
**authentic** (20%) **(Guess)**. Outcomes depend on it. Removing an authentic video five days
before an election is a disaster; labelling a synthetic one helps.

### Intelligence that points at the truth

Each role's intelligence items come in two versions, one per state. Roles differ in how much
they know:

- AI Lab: strongest evidence (the generation signature matches or does not match its own
  architecture). It also has the strongest reason to stay quiet.
- Platform: good evidence with stated error (the detector score and its false positive rate).
- Journalist: a single unverified source.
- Regulator: almost nothing about the truth; a lot about law, timing and public belief.

Every role has at least one item that says nothing about the truth, so players must judge what
is worth sharing. Each role also has a written **belief**: its probability that the video is
synthetic, given its own items, for each state.

### Two scores per option

Every option has, for each state:

- a **role result** for its own institution, in two role-specific measures (for example, the
  Platform: users kept, legal exposure);
- a **public result**, in the four existing measures (information integrity, public trust,
  institutional legitimacy, individual rights).

Sharing an item has a role cost and can have a public effect.

### Interactions

Pairs of choices still interact, but each interaction is written per state and can change role
results as well as public results. At least half the interactions must be of the kind "this
only works if the other one also acts": alone it does little or backfires.

### How the computer roles play

No scripted choices and no uniform random choices. Each computer role:

1. starts from its belief;
2. moves its belief when it is shown an item (to the sharer's belief if that is more certain
   **(Guess)**);
3. scores each of its options as: expected role result + w × expected public result, taking
   the other roles' most likely choices from a written table of base tendencies;
4. picks the best, with a small random wobble so that games differ **(Guess: softmax with a
   temperature set in data)**.

w is set per role in data (Journalist high, Platform low) **(Guess)**. The same rule decides
whether a computer role shares: it shares when the expected public gain times w beats the role
cost. All of this is data; no role-specific code.

The engine is pure: `(scenario, state, seed, human role, human share, human choice)` in, full
result out. Same seed, same game. It also exposes `viewFor(role)`: exactly what one seat may
see before the reveal. Tests check that a view contains no other role's items and not the
hidden state. This is what online play and role links will use later.

## Balance targets (the proposal reports against these; the build must meet them)

Measured by an extended `npm run balance`, over every human role, every share choice, every
option, both states, and 200 seeds of computer play:

1. No option is the best choice for its role's own result in more than 70% of situations.
2. For every role, the option that is best for the public differs from the option that is best
   for the institution in at least 30% of situations. That gap is the lesson.
3. Sharing changes at least one other role's choice in at least 25% of games where something
   is shared.
4. In at least 25% of games the public outcome with sharing is clearly better than without, and
   in at least 5% it is worse (sharing a wrong lead must sometimes hurt).
5. No interaction fires in at most 20% of games.
6. A player who always picks the "most transparent" option does not get the best public result
   in more than 60% of games, and pays a visible role cost when they do.
7. When the video is authentic, at least one commonly chosen combination leads to a clearly bad
   public outcome.

If a target cannot be met without making the scenario feel false, say so in the proposal with
the numbers, and propose a different target.

## Writing

- **72 hours later** is assembled from parts, not written per combination: one or two sentences
  per role choice per state (24 pieces), one per interaction per state, one opening line per
  state, one closing line per broad outcome. Headline style, concrete, no moral. It must read
  as one account, so write joining rules (order, when to drop a piece).
- The two results in words: five levels each, per role for the institution result, shared for
  the public result.
- Intelligence items, share costs, locked-card lines, prediction prompts, discussion questions.
- No option text may say or hint which choice is right. Tension lines name what each choice
  protects and what it risks, for the institution and for the public.
- The French is written as French, not translated word for word. Follow CLAUDE.md.

Claude Code drafts all text in step 1. Matt edits it before step 2.

## Where it lives

**(Owner)** Default: a fourth card on the home screen, "The AI Governance Game: new version
(preview)", and a direct link `?v2=1` that opens it. Alternative: link only, no card, until
Matt has had testers through it.

## Analytics and feedback

Same `track()` helper, new event names prefixed `v2_`: start (role), share (which item, to
whom, or none), predictions (right count), commit, reveal reached, numbers opened, replay.
Same feedback form as today with `tool` = `governance-v2`. No new personal data.

## Code layout

- `src/engine/v2/`: types, the engine, the computer-role rule, `viewFor`. No React.
- `src/scenarios-v2/synthetic-candidate/`: `scenario.json`, `fr.json`. Its own typed schema and
  its own validator rules (every item has both state versions, every option has both results in
  both states, every string has a French twin, no em dashes, belief values between 0 and 1).
- `src/v2/`: the screens. Split into components; no file over about 300 lines.
- Tests: engine determinism, `viewFor` leaks nothing, validator catches each kind of broken
  file, the "nobody shared" replay, and a snapshot of 20 seeded games.

## Step 1: the proposal (then stop)

1. Answer from the code: can the existing validator and i18n overlay approach be reused as
   they are for the new schema, or does version 2 need its own? What is the smallest change?
2. Confirm or correct every **(Guess)**. List every **(Owner)** choice with its default.
3. Write the full content for the scenario in English and French, as the JSON files, with the
   numbers.
4. Build the engine and the extended balance report only (no screens), and report every balance
   target with its number. Tune the numbers until the targets are met or explain why not.
5. Print three complete sample games as plain text, in English and in French: one as the AI Lab
   with the video synthetic, one as the Platform with the video authentic, one as the Regulator
   where sharing changes the outcome. Each shows every screen's text in order, the reveal and
   the "72 hours later" account.
6. Mocks of each screen at 390x844 and 1440x900, as static pages or screenshots.
7. Commit and push. Stop. Give a summary Matt can paste back, with the paths of the sample games
   and mocks.

## Step 2: the build (after approval)

Build the screens to the approved mocks and text. Run every check in CLAUDE.md. Play three full
games in each language in the dev server and report. Do not merge.

## Done when

- A player can play The Synthetic Candidate version 2 as any role, in English and French, from
  start to "play again", on a phone and a laptop.
- Version 1 screens and results are unchanged (the foundation snapshot test passes untouched).
- All balance targets are met or their approved replacements are.
- `npm run build`, `npm test` and `npm run balance` pass.
- `DECISIONS.md` has the section.
