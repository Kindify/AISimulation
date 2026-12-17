# Approval: version 2 core loop, step 1 (governance sim)

17 December 2026. Approves the proposal at commit b7f19ec on `v2-core-loop`, with the changes
below. Where this file differs from `BRIEF-v2-core-loop.md` or the proposal, this file wins.

## Approved as proposed

- Version 2 has its own scenario folder (`src/scenarios-v2/`), schema and validator, chained
  into `npm run validate`. The French file mirrors the English text tree, checked leaf for leaf.
- A received item adds its own evidence to what the role already believes.
- Softmax choice with temperatures in data. Per-role public weight w in data.
- The second wording of each item for the recipient and the reveal ("The platform's
  detector...").
- The screen order, the reveal order, and numbers behind "Show the numbers".
- Game length of 9 to 12 minutes. The entry says "About 10 minutes".
- The text, as drafted. Matt has read it quickly and will tune wording after playing.

## Owner choices

1. **Where it lives:** link only. `?v2=1` opens version 2. No home card yet. The home page and
   every version 1 screen stay exactly as they are.
2. **Reveal pacing:** the default, one scrolling page with sections that open in turn.

## Changes to make first, before any screen (numbers and data only)

Do these as the first commits of step 2, and report the full balance table again after them.

1. **Odds become 70% synthetic, 30% authentic.** Re-tune numbers only. Do not rewrite text
   unless a sentence becomes false.
2. **Every target is judged "as played"**, weighted by the real odds, not with the two states
   weighted equally. Print both, but "as played" decides met or not met.
3. **Target 4 is replaced:** with sharing, the public outcome is clearly better in at least 15%
   of games and clearly worse in at least 5%, and better is at least twice as common as worse.
4. **Target 2, journalist:** at least 25% as played is acceptable if 30% makes the role feel
   false. The other three roles stay at 30%.
5. **Target 6** stays at 60% as played.
6. **The AI Lab needs an upside.** Today its median result is negative and it lands in the top
   two levels in about one game in five. Add a reputational gain when its disclosure is used by
   another role and turns out right. Aim: every role reaches its top two result levels in at
   least 30% of games as the human seat, and its bottom two in at least 20%. Report the level
   table per role.
7. **Less predictable computer roles.** In the synthetic state each computer role picks one
   option about 75 to 86% of the time. Aim: no computer role picks any one option more than 70%
   of the time in either state, as played, without the choices becoming implausible. If a role
   cannot get there and stay believable (the platform keeping to policy when the video is real
   may be one), say which and why.
8. **Interaction labels must fit both states.** "Advisory with proof" appears when the proof
   found nothing. Give labels per state, or neutral labels.

If any of 1 to 7 cannot be met together, stop after the data commits and report the numbers
with a proposed trade-off, before building screens.

## Text fixes

- French labels need the space before the colon: "Partager avec :", "Ce qu'il vous en coûte de
  le partager :", "Votre prévision :" is already right. Check every label in
  `src/v2/strings/fr.json`.
- Run a check that no v2 string in either language contains an em dash (already true; keep it
  in the validator).

## Build notes for step 2

- Screens in `src/v2/`, split into components, no file over about 300 lines. Styles follow the
  version 1 look (same fonts and colours). No new dependencies without asking.
- Phone first: 390 wide must work with no sideways scroll. On the reveal at phone width, "What
  each role knew" shows one role per card, stacked, yours last.
- The predict step keeps its small "Skip" link.
- Keyboard and screen reader: every choice is a real button or radio input with a label.
- `?v2=1&lang=fr` opens version 2 in French. The EN/FR toggle is available on the pick screen.
- Add the 20-game snapshot test now that numbers are approved, after the data changes above.
- Analytics events as in the brief, prefixed `v2_`. Feedback form with `tool` =
  `governance-v2`; check that the static form in `index.html` already declares every field
  sent.
- Regenerate the sample games and mocks after the data changes and commit them.
- Do not change anything in version 1: the foundation snapshot test must pass untouched.

## Known and accepted

- The French has not been read by a French speaker other than Matt's quick look. It gets a
  proper read before a home card is added.
- Balance and wording will be tuned again after real play. New scenarios come later, as data
  in the same format.
