# 004 The planner shows days, and Help explains
Status: done
Mode: deliver   Size: story   Needs plan: no

## Why

Luke plans a walking day from the planner: when it gets light, when it gets dark, and how long that leaves. The
planner answered for a night instead, pairing an evening with the next morning. Its button, `Pick a date`, read as if
it would change Today's date. And both screens spent room on notes that need reading once.

It worked if a date shows its own morning, evening and daylight at a glance, and the notes are one tap away.

## Acceptance

Story 002's faked phone, places, tolerances and names apply.

**AC-1 It is called the planner.** Today's button reads `Planner`.

**AC-2 A day is its own morning and evening.** Given Grand Canyon on 2026-10-20, the planner's 20th is titled `Tue, Oct 20`
and its table reads:

| | Morning | Evening | Daylight |
|---|---|---|---|
| Sunrise / sunset | 6:40 AM | 5:46 PM | 11h 6m |
| First / last light, civil | 6:14 AM | 6:12 PM | 11h 58m |
| Horizon back / gone, nautical | 5:44 AM | 6:42 PM | 12h 58m |
| Full dark ends / starts, astronomical | 5:14 AM | 7:11 PM | 13h 57m |

Below it is the night that begins that evening, laid out as on Today: `7h 41m of moonlight Tue night`, `Waxing gibbous, 74%
lit`, `Up 2:55 PM to 1:53 AM Wed`, `Dark without moon: 4h 22m`. Today's dial and table are unchanged.

**AC-3 Extremes.**

| Day | Shows |
|---|---|
| Fairbanks 2026-06-20 | `2:58 AM`, `12:46 AM Sun`, `21h 48m` |
| Utqiagvik 2026-06-21 | 002 AC-5's phrases, each with `24h 0m`; `It doesn't get dark Sun night`, and no line for dark without moon |
| Utqiagvik 2026-11-18, then 11-19 | sunset `1:41 PM` after a sunrise the same day; then `Sun stays down` and `none` |
| Longyearbyen 2026-12-21 | `Sun stays down`, `none`; moonlight and dark without moon add up to 24 h |
| Yosemite 2026-11-01 | `6:24 AM PST`; the zone line names both zones, and each time its own. 11-02 has `PST` alone, unsaid beside the times |

**AC-4 Help.** Today and the planner have a `Help` button at the top right. Help says how to read the dial, what a day in
the planner is, and that times assume a flat horizon. None of these notes is on Today, the planner or Settings. Its one
button goes back to where it was opened from, the planner with its month and day as they were.

**AC-5 It still fits.** 002 AC-22 and AC-27 and 003 AC-16 hold, on Help too.

## Experience

**What changes in stories 002 and 003.** Everything not named here stays as it is.

| Before | Now |
|---|---|
| 002 AC-6, 10, 17, 19: `Night of …`, evening then next morning, and a list of four facts | AC-2, AC-3. `Daylight` moved into the table |
| 002: planner rings show the night from noon | The ring is the date's own day; the inner arc is still the night that begins that evening |
| 002: the planner's key, Today's flat-horizon note, Settings' About text | On Help. About keeps the version |
| 003 AC-15: every action is in the bar; `Pick a date` | Help is on top, being rare like the coordinates and the date picker; `Planner` |

- `Daylight` is the time between the two shown minutes. With only one of them, or none, it is the light from one solar
  midnight to the next.
- Three figures and a zone's name don't fit side by side on a phone, so on the two days round a clock change the zone goes under
  the time.
- Under 30 seconds of moonlight is `No moonlight`.
- If a new version reloads the app while Help is open, it reopens on the screen Help was opened from.

## Data contract

Story 001's, plus `SkyDay.daytime`: the sun's and moon's crossings from the solar midnight before the date's solar noon to the
one after. A civil day won't do: Fairbanks's sunset at 00:46 belongs to the evening before.

## Decisions

- 2026-12-27, Luke: rename the page; a day is its morning and evening; Today stays; notes go to Help; daylight for each pair;
  shared blocks rather than separate pages.
- 2026-12-27, Claude: the name `Planner`; the moon stays with the night that begins that evening, since that is the night
  camped, and says so; Help is a screen like the others, not a dialog.
- 2026-12-27, Claude, after review: the page is titled with one date, so the planner's moon times say the weekday when they are
  on another, as 002 AC-6 has it for the table. The planner keeps its `Help` when the phone's clock is wrong.
