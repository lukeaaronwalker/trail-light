# Plan: 003 Location and reach

**Approach.** Still functions from state to HTML. Shared parts first; screens only compose them.

- `controls.ts` (new): `button` (filled, outlined, icon), `bar` (thumb first), `choiceGroup`, `toggle`, `field` (label, control,
  hint, error).
- `preferences.ts` (new): one table of each setting's values and default, kept as `trail-light.<name>`; appearance keeps its key.
  `main.ts` has one `change` handler for them all.
- `data-hand` on `<html>`; CSS alone mirrors the bar and landscape.

**Slice A: AC-1 to 4, 15, 16; AC-13's switch and hand.** The two files above, `icons.ts`, `app.css`, `main.ts`, `today.ts`, `planner.ts`,
`settings.ts`, `locationScreen.ts`, `location.ts`. `locate` takes an `AbortSignal`: aborted, it neither answers nor saves. It replaces the
request counter. Leave out `Enter coordinates` and the pencil.

**Slice B: AC-5 to 14, 17, 18, and AC-15 and 16 on the new screen.**
1. Focus: `sky.ts` (`skyNow` adds `levels`, an `UpOrDown` for each; `sun` stays), `table.ts` (names), `dial.ts`, `today.ts`,
   one `preferences.ts` row.
2. `coordinates.ts` (new, pure): text to place or message; zone fit.
3. `enterScreen.ts` (new); `location.ts`: `Spot = Fix | Entered`, same key, `enteredByHand: true` only on `Entered`; `words.ts`,
   `today.ts`, `planner.ts`, `locationScreen.ts`, `main.ts`, README.

**Risks**
- *Sticky in a grid* stays inside its grid area: in landscape the bar spans all rows, with its height reserved below. Set
  `scroll-padding-bottom`.
- *`Finding…`:* replace only the label and use `aria-disabled`, so focus and size stay.
- *Fit:* 390 × 844 and 844 × 390 must still not scroll.
- *`-0 6.0`* is south: read the sign from the text.
- *400 zones:* build the list only when the form opens.
- *Twilight now:* compare the geometric altitude, not `sunAltAz`.
