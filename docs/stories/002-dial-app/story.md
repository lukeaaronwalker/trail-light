# 002 Dial app
Status: done
Mode: deliver   Size: story   Needs plan: yes

## Why

Luke is on a trail with no signal and pulls out his phone for a second. He needs to see how much
daylight is left, how much moonlight the night will have and when the sun rises, and how far off each
is from now. At home he asks the same of the nights of a trip he is planning. Story 001 calculates all
of it; nothing shows it yet.

It worked if one look at the open app answers the first three, in sunlight and in the dark; if the app
opens in airplane mode; and if a time can't be misread, because its zone is always beside it and an old
"now" or an old location never passes for a current one.

## Acceptance

The clock, GPS and phone zone are faked in the browser. Places are story 001's, by name, and the
expected times come from its USNO values. In expected text a sky time may differ by 1 minute, a length
or countdown by 2 and a percentage by 2; everything else is exact. "Appearance" is the setting in AC-20.
Changed after user testing and review (*Decisions, second round*): AC-2, 4, 6, 7, 10, 14, 15, 17, 18, 19 and 22.

### Today

**AC-1 By day.** Given a fix at Grand Canyon and the clock at 2026-10-20 17:00 MST, then Today shows
`Daylight left` / `46m` / `Sunset 5:46 PM`; `7h 41m of moonlight tonight`, `Waxing gibbous, 74% lit`,
`Up 2:55 PM to 1:53 AM`; and this table:

| | This evening | Wed morning |
|---|---|---|
| Sunset / sunrise | 5:46 PM, in 46m | 6:41 AM, in 13h 41m |
| Last / first light, civil | 6:12 PM, in 1h 12m | 6:15 AM, in 13h 15m |
| Horizon gone / back, nautical | 6:42 PM, in 1h 42m | 5:45 AM, in 12h 45m |
| Full dark starts / ends, astronomical | 7:11 PM, in 2h 11m | 5:15 AM, in 12h 15m |

**AC-2 After dark.** Given the same place at 21:30, then `Sunrise in` / `9h 11m` / `6:41 AM`;
`Moonlight for 4h 23m more`; and, in place of the table, what is still ahead in time order: `Moon sets`
1:53 AM, 4h 23m; `Full dark ends` 5:15 AM, 7h 45m; `Horizon back` 5:45 AM, 8h 15m; `First light` 6:15 AM,
8h 45m; `Sunrise` 6:41 AM, 9h 11m.

**AC-3 Dusk.** Given 17:50, then `Sunrise in` / `12h 51m`, the table stays, its sunset cell reads
`5:46 PM, passed` and last light `in 22m`.

**AC-4 The moon row in each case.**

| Place, clock (local) | Heading | Also shows |
|---|---|---|
| Grand Canyon 2026-10-21 02:30 | `No more moonlight tonight` | `Sunrise in` / `4h 11m`; list starts with `Full dark ends` |
| Grand Canyon 2026-11-08 20:00 | `No moonlight tonight` | `New moon, 0% lit` |
| Yosemite 2026-10-31 20:00 | `Moonlight from 11:20 PM PDT for 7h 37m` | `Waning gibbous, 56% lit`, `Up from 11:20 PM PDT` |
| Kotzebue 2026-03-21 23:00 | `Moonlight for 5h 23m more` | `Up until 4:23 AM, then from 7:00 AM` |
| Kotzebue 2026-03-22 05:00 | `Moonlight from 7:00 AM for 48m` | the same |
| Grand Canyon 2026-11-01 17:00 | `… of moonlight tonight` | `Up from` a time after midnight, without that afternoon's moonset at 1:32 PM |
| Utqiagvik 2026-06-21 12:00 | `It doesn't get dark tonight` | |

**AC-5 No sunset, no sunrise.** Utqiagvik 2026-06-21 12:00 shows `Sun is up` / `No sunset` /
`in the next 48 hours`, and the four table rows read `Sun stays up`, `Light all night`,
`Horizon stays visible`, `Never fully dark`. Utqiagvik 2026-12-21 12:00 shows `Sun is down` /
`No sunrise` / `in the next 48 hours`.

**AC-6 A time on another date says so.** Fairbanks 2026-06-21 00:20 shows `Daylight left` / `26m` /
`Sunset 12:46 AM`. In the planner, the night of Jun 20 there shows `12:46 AM Sun` under `Sat evening`
and `2:59 AM` under `Sun morning`. When the center's countdown is 24 hours or more, its time adds the
weekday: Utqiagvik 2026-08-01 00:00 shows `Daylight left` / `26h 1m` / `Sunset 2:01 AM Sun`.

### The dial

One turn is 24 hours of elapsed time, clockwise, with the start of the next date (`midnight`) at the
bottom: 15° an hour, on every date. Colors are by name from *Look*. Angles are clockwise from the bottom.

**AC-7 The ring matches the times.** Given AC-1 (light), the ring is `daylight left` at 5:30 PM, then
`civil` at 6:00 PM, `nautical` at 6:27 PM, `astronomical` at 6:57 PM, `dark` at midnight,
`astronomical` at 5:30 AM, `nautical` at 6:00 AM, `civil` at 6:28 AM and `daylight` at 7:30 AM and noon. The
hand is at 5 PM and ends at the ring's outer edge. The moonlight arc is painted at 6:30 PM and 1:30 AM, not at
5:45 PM or 2:15 AM.

**AC-8 Clock change, split moon, polar.**
- Yosemite at 2026-11-01T08:30Z (1:30 AM PDT): the hand is at 22.5°; the ring is `civil` at 109° and
  `daylight` at 113° (sunrise, 7 h 24 m after midnight).
- Kotzebue 2026-03-21 23:00: the moonlight arc is painted at 60° and 111°, not at 85°.
- Utqiagvik 2026-06-21 12:00: the ring is `daylight left` all the way round, with no moonlight arc.

### Time zone and now

**AC-9 The zone is beside the times.** Today, and the planner's chosen night, show the zone's
abbreviation, or its name where US English has none, with its UTC offset for the date shown:

| Place, date | Label |
|---|---|
| Grand Canyon, any date | `MST, UTC−7` |
| Yosemite 2026-07-15 / 2026-12-15 | `PDT, UTC−7` / `PST, UTC−8` |
| Fiordland 2026-12-27 | `New Zealand Daylight Time, UTC+13` |
| 27.99, 86.93, Asia/Kathmandu, any date | `Nepal Time, UTC+5:45` |

**AC-10 The night the clocks change.** Yosemite, night of 2026-10-31: the label is
`PDT, UTC−7, then PST, UTC−8`, and each time carries its own: `6:01 PM PDT`, `6:28 PM PDT`,
`5:57 AM PST`, `6:24 AM PST`. At 2026-11-01T08:30Z, Today shows `Sunrise in` / `5h 54m`
(real hours, though the clock face suggests 4h 54m) and `6:24 AM PST`. At 17:00 PDT on 10-31 it shows
`Daylight left` / `1h 1m` / `6:01 PM PDT`, without the word `Sunset`. The night of 11-01 shows
`PST, UTC−8` alone.

**AC-11 The place's zone, not the phone's.** Given a fix saved at Grand Canyon, the phone now on
America/Chicago and GPS failing, then at the instant of AC-1 every time and the label are as in AC-1.

**AC-12 Now moves.** Given AC-1 left open, when the clock reaches 17:01, then `45m` shows without a
touch. Given AC-1 hidden (screen locked), GPS failing and the clock set to 2026-10-21 08:00, when the
app is visible again, then within a second it shows only the new values: `Daylight left` / `9h 45m` / `Sunset
5:45 PM`,
`Thu morning` and `GPS fix 15h ago`.

### Location

**AC-13 First run.** Given nothing saved, then the app shows `Where are you?` and `Use my location`, and
has not asked for location. On tap it asks, shows `Finding you…`, then Today with `GPS fix just now`.
Settings is reachable; the planner is not offered.

**AC-14 First run fails.** On denial: `Location is off for Trail Light`, how to turn it on, and
`Try again`. When unavailable or timed out: `No GPS fix yet`, `Go where you can see open sky, then try
again.` and `Try again`.

**AC-15 A saved fix shows at once.** Given a saved fix and GPS that never answers, then Today shows that
place's times immediately with `finding you…`. When GPS answers, the new place replaces it. When GPS
is denied the line ends `location is off`; when unavailable or timed out, `no new fix`. In both the times stay.
With the clock at AC-1's instant and GPS failing, a fix saved 3 days earlier reads `Old GPS fix, 3d ago`, and
one dated 2 days later reads `Old GPS fix, age unknown`, both in a filled tag, on Today and in the planner.

**AC-16 Storage refused.** Given `window.localStorage` throws when read, then the app still opens on
`Where are you?`, a fix still shows Today, ending `can't be saved on this phone`, and Appearance works
until the app is closed.

### Planner

**AC-17 Choose a night.** Given Grand Canyon on 2026-10-20, when `Pick a date` is tapped, then
October 2026 shows with the 20th chosen and marked as today, and below it `Night of Tue, Oct 20`;
`At your location, 36.100° N, 112.100° W`; `MST, UTC−7 · GPS fix just now`; Moonlight `7h 41m, 74% lit`,
Moon `Up 2:55 PM to 1:53 AM`, Without moon `4h 22m`, Daylight `11h 6m`; and AC-1's table, with the same row
names and times, headed `Tue evening` and `Wed morning`, without countdowns. Tapping the 25th shows `Night of
Sun, Oct 25` and `100% lit`.

**AC-18 Any month.** The arrows move one month and keep the day of the month, or the month's last day if
it is shorter. The month title carries a small down arrow; tapping it opens the phone's date picker, and
choosing 2027-09-11 shows that night in September 2027. Before January 1951 and after December 2099 the arrow is disabled, and a
date outside that range is ignored. `Today` returns to Today.

**AC-19 Extremes in the planner.**

| Night | Rows | Moonlight / without moon / daylight |
|---|---|---|
| Utqiagvik 2026-06-21 | as in AC-5 | `none` and a percentage / none / 24h 0m |
| Utqiagvik 2026-11-18 | sunset `1:41 PM`, sunrise `none` | not checked |
| Longyearbyen 2026-12-21 | `Sun stays down`, `No first light`, then times | the first two add up to `24h 0m`; daylight none |
| Kotzebue 2026-03-21 | civil `10:05 PM`, `7:48 AM`; Moon `Up until 4:23 AM, then from 7:00 AM` | `7h 6m, 15% lit` / 2h 37m / not checked |

### Appearance

**AC-20 Four modes.** Settings offers `Dark`, `Light`, `System` and `Time of day`, with `Time of day`
chosen at first. A choice applies at once on every screen and is kept when the app is reopened.
`System` follows the phone, also when it changes while the app is open.

**AC-21 Time of day follows the sun.** Given Grand Canyon left open with the phone set to light, then
the app is light at 17:44, dark at 17:48 and light again at 06:44. In Utqiagvik it is light at midnight on
2026-06-21 and dark at noon on 2026-12-21. With no
location it does what `System` does.

**AC-22 Readable.** In both appearances, on every screen: text is at least 14 px and has at least 7:1
contrast with what is behind it; the hand, and the moonlight still to come (its outline, in light), have at
least 3:1. In dark every shade of the night on the dial has at least 2:1 with the background and 1.5:1 with
the shade beside it. A 1% moon's arc is at least 5 px wide on the dial, also at 320 wide. At 390 × 844 Today and the
planner fit without scrolling (AC-1, AC-2 and AC-17); at 375 × 667 the dial and moon row do; at 320 wide
nothing is cut off or scrolls sideways. At 390 and 320 wide the words in the dial's center stay at least 4 px
from the moonlight arc and the hand, and the hand touches no time at the rim, among others at Grand Canyon
2026-12-24 17:20 (a two-digit countdown just after sunset, a nearly full moon) and in AC-10.

**AC-27 On its side.** With the phone in landscape, Today shows the dial on the left at nearly the full
height, with the place, moon, times and buttons beside it. At 844 × 390 it all fits; at 667 × 375 and
844 × 340 the right side scrolls and the dial stays put. Nothing is cut off or scrolls sideways, also at
568 × 320. The planner and Settings keep their one column.

### Offline

**AC-23 Opens with no network.** Given the build served from `/` or from `/trail-light/` and opened once
until Settings says `Ready to use offline`, when the network is off and the app is reopened, then Today
(with a saved fix), the planner and Settings all work and look the same. Until then Settings says
`Not saved for offline yet. Keep Trail Light open while you have a signal.`

**AC-24 Nothing leaves the phone.** Over first open, a fix, the planner and a reopen, every request goes
to the app's own address, none carries a location, and after `Ready to use offline` the only one
is the check for a new version.

**AC-25 A new version gets in, a broken one doesn't.** Given version A ready offline and version B on the
server, when the app is opened with a signal and then opened or returned to again, then Settings shows
B's version, also with the network off. If any file of B fails to download, A goes on working, offline too.

**AC-26 Installable.** The manifest names Trail Light, starts within its own folder, displays standalone
and has 192 and 512 px icons; the page has a 180 px touch icon. All of them load.

## Experience

**Screens.** Today, planner, settings, and the location screen that stands in for Today until there is a
fix. One is shown at a time; there is no history. Moving to a screen puts focus on its heading.

**Location screen**

| State | Shows | Tap | GPS answers | GPS fails |
|---|---|---|---|---|
| First run | *Where are you?* `Trail Light works out sun and moon times from your location. It stays on this phone.` | asks; → finding | – | – |
| Finding, or the prompt is open | `Finding you…`, `This can take 30 seconds.`, button disabled | – | → Today | → failed |
| Failed | AC-14; denied adds `Open the iPhone's Settings, then Privacy & Security, then Location Services, and turn it on. In the list there, allow Trail Light or, if it isn't listed, Safari Websites. Then try again.` | asks; → finding | – | – |

When not opened from the Home Screen, it adds: `To use it without signal: tap Share, then Add to Home
Screen, and open it once from there while you are still online.`

**The location line** (Today) is coordinates to 3 decimals, `36.100° N, 112.100° W`; then the zone; then
the fix's age and what is happening. It is a button that asks for a new fix. Age is
`just now` under 10 minutes (story 001 accepts a fix that old), then `25m ago`, `15h ago`, and `3d ago` from 48 hours.
From 24 hours, `GPS fix 28h ago` becomes `Old GPS fix, 28h ago` in a filled tag. A fix dated more than 10 minutes
ahead of the clock is `Old GPS fix, age unknown` in the same tag. The line breaks between facts, never inside
one, except a zone label too long for a line. The planner shows the same place, zone and age, without the rest.

**Events on any screen**

| Event | Outcome |
|---|---|
| Opened with a fix saved | Today from the saved fix, and a new fix is asked for (AC-15) |
| Clock minute turns | Today updates; the planner moves its today mark at midnight; appearance follows the sun |
| Phone wakes, or the app is returned to | As a minute turning, at once, and a new fix is asked for. The screen and the planner's chosen date stay |
| Second request while one is pending | Only the latest one's answer is shown |
| A request fails with a place on screen | The place stays, even if it was never saved; only the line changes |
| New fix while in the planner | The month and night are recalculated for the new place; the chosen date stays |
| Phone moves to another zone | The place keeps its fix's zone until a new fix brings the new one |
| A new version finished downloading | Used the next time the app is opened or returned to, never while it is being looked at |
| Phone's clock outside 1951 to 2099 | `Can't work out the sky for this date. Check the phone's clock.` in place of Today and the planner; the planner's month title, arrows and picker are not shown, and `Today` stays |
| No signal, mid-use | Nothing changes |

Planner and settings hold no pending state: months are calculated on the tap.

**What Today says**
- **Center:** AC-1, 2, 5, 6 and 10, from `skyNow().sun`.
- **Table or list:** the list when the sun is down, no dusk is ahead and a dawn or sunrise is; otherwise the
  table. The list includes moon rises and sets in the night's window. A level with no crossing puts one
  phrase across both columns:

| Level | never goes below | never comes above |
|---|---|---|
| horizon | `Sun stays up` | `Sun stays down` |
| civil | `Light all night` | `No first light` |
| nautical | `Horizon stays visible` | `Horizon stays gone` |
| astronomical | `Never fully dark` | `Fully dark throughout` |

  A level crossed one way only shows `none` for the other. On Today the left heading is
  `This evening` when the night is that date's; otherwise both headings use the weekday. A time not on its
  column's date adds the weekday (AC-6).
- **Moon heading:** before dark, the night's total; in moonlight, what is left of this stretch; in dark
  with more to come, when and how long; otherwise none left; and AC-4's two texts for nights with none.
- **Moon times,** the same on Today and in the planner: each stretch the moon is up in the night's window that
  overlaps the dark, or every stretch when none does: `Up A to B`, `Up until B`, `Up from
  A`, `Up all night`, or `Doesn't rise tonight`; two are joined by `, then `. The disk is lit on the right when
  waxing in the northern hemisphere, and mirrored in the southern.
- **Countdowns** are from the current clock minute to the event's displayed minute, in real elapsed time;
  `under 1m` when that is zero. A length is `46m`, `7h 41m`, `24h 0m` or `none`.
- **The flat-horizon note:** on Today, `Times assume a flat horizon. Peaks hide the sun sooner.` In settings,
  `Times assume a flat, sea-level horizon. Peaks and canyon walls hide the sun sooner. Cloud and trees are not
  counted.`

**Look.** `approved-look.png` is the look Luke approved; its numbers are from another place and an older
moonlight definition. `today-light-and-dark.png` and `planner-settings-first-run.png` extend it. Where a
picture and an AC differ, the AC wins. The planner adds the location and zone lines under the night's title.

| Name | Light | Dark |
|---|---|---|
| background / text / secondary / lines | F3F6F8 / 0F1B24 / 45545F / C9D3DA | 05090D / D5DEE5 / 93A3AF / 22313C |
| `daylight left` / `daylight` | FFC61A, outlined in text color / E9E2C4 | C79A1E / 5A4A17 |
| `civil` / `nautical` / `astronomical` / `dark` | 9DBDD3 / 54809F / 234A66 / 0A1A27 | 8DB0C9 / 638CA8 / 45697F / 2C4A60 |
| moonlight to come / passed | FFFFFF, outlined in text color / B4C0C9 | C9D4DB / 3B4851 |
| button / its text | 0F1B24 / FFFFFF | 1A2A36 / D5DEE5 |
| old-fix tag / its text | 0F1B24 / F3F6F8 | D5DEE5 / 05090D |

- Font: Barlow 500, 600, 700, shipped with the app. Dial, in a 350 box: ring 28 wide at radius 124, moonlight
  arc at radius 97, 6 wide plus 8 × the illuminated fraction, hand from 86 to 140, times at the rim from 149.
- Center, at 390 wide: 17 px lines round a 50 px countdown, 44 px from `10h 0m` up; the line under `No sunset` or
  `No sunrise` is 15 px. At 320 wide the lines are 15 px and the countdown shrinks with the dial.
- `daylight left` runs from now to sunset, only while the sun is up; all other daylight is `daylight`.
  Sunset and sunrise are written at the rim when they happen, and `noon` or `midnight` gives way when one is
  within 20°.
- Planner rings are the same dial, small: daylight in the `daylight left` color, twilight all `nautical`, the moon arc
  2 to 5 wide, secondary color in light and moonlight color in dark. Each day's spoken label is like
  `Tue, Oct 20. 7h 41m of moonlight, 74% lit`, or `Sun, Nov 8. No moonlight, 0% lit`. The dial's names sunset,
  sunrise and the moonlight times.
- The planner's day rows grow from 50 to at most 60 px to use a tall screen. Its key reads `Outer ring: day and night.
  Inner arc: moonlight between last and first light, thicker when the moon is fuller.`
- Before anything is painted the page is dark, so opening it at night never flashes white.

## Data contract

`skyNow`, `skyDay`, `skyDays`, `savedFix` and `locate` as story 001 defines them; the screens recalculate
none of it. What they add is only arithmetic on its instants:
- **Moonlight** is the total length of `night.moonlit`, so it counts from civil dusk to civil dawn.
  **Without moon** is the length of `night.dark` less that; it is not the astronomical "full dark".
  **Daylight** is the length of the civil day's `daylight`.
- **The moonlight arc** is `night.moonlit`, so the arc and the number always agree.
- **A date in the planner** means the night that begins that evening (`skyDay(date).night`).
- **Zone label:** from the device's own zone data in US English, at the start and end of the night's window; both
  are shown when they differ. A short name that is only an offset (`GMT+13`) is no abbreviation: the label
  uses the long name, and a single time on a clock-change night carries the offset, `9:36 PM UTC+13`.
- **Stored on the phone:** story 001's fix, and the appearance. Unreadable appearance counts as `Time of day`.

## Out of scope

- **A place other than here** → story 003, before the first deployment (see *Decisions*).
- Deployment, a custom address, app stores, an Apple developer account.
- Checks only a real iPhone can answer, done with Luke once it is deployed: first, whether iOS gives an installed
  web app its location at all (developers report denials on iOS 26 where Safari worked), and which name it is
  listed under in Location Services; then a cold GPS fix in airplane mode, whether iOS asks for location at
  each launch, the status bar's color, opening after a restart in airplane mode, and reading the dial in full sun.
- Search by place name, maps, terrain, weather, notifications, widgets, other languages, 24-hour times.
- A full-size dial for a planned night; the planner's small rings and table are the approved design.

## Decisions

2026-12-27.
- **Luke: the Dial,** from three mockups: "Easier to read."
- **Luke: appearance is dark, light, system or time of day,** in settings.
- **Luke: "Always show the time zone [being] presented (include UTC offset)."**
- **Luke: other places, yes, "if it doesn't add too much to the build".** *Designer:* split into story 003. The
  dial, three screens, four appearances and the offline shell already fill one reviewable PR, and
  places adds a form, a saved list, a zone choice and a "here or there" state to each screen. Every
  screen takes its place as an argument, so 003 adds to this and reworks nothing. It costs Luke no time in
  use, as nothing is deployed yet.
- **For 003, settled now: the zone of another place is a required choice, never a guess.** Tested against
  the full boundary data (geo-tz), the small library `@photostructure/tz-lookup` (CC0, 73 KB, 29 KB compressed)
  gave the wrong offset for 132 of 4,503 random points in and around the contiguous US. In Idaho's River of
  No Return wilderness (45.4, -114.7) it was an hour off: the misses are remote land near borders, where
  people backpack, and a list would still be needed to correct them. So: a list, common US zones first,
  nothing preselected, and a refusal when the zone is over 4 hours from what the longitude implies, which
  also catches a missing minus sign. Coordinates accept a pasted `43.115, -109.640`.

Designer:
- **Time of day is the default,** because it gives the approved mockups as they were shown: light by day,
  dark at night. It turns at sunset and sunrise.
- **The dial counts elapsed hours from midnight,** not clock positions, so arcs are true lengths on days of 23
  and 25 hours.
- **The moonlight arc starts at dusk,** where the mockup drew it from moonrise in daylight. It now draws the
  number beside it.
- **The sliver of daylight left is outlined in light mode:** yellow on the pale background is only 1.5:1, too
  faint in sun. 13 px text became 14.
- **The first request for location waits for a tap,** because a refusal is hard to undo on an iPhone.
- **After install the app still asks its own server for a new version** when it opens with a signal. Without
  that it could never be fixed. The request carries nothing about Luke.
- **Settings shows the version and whether the app is ready offline,** so Luke can check before leaving signal.
- **Phase name added to the moon row:** Luke's first request asked for the phase.

**Second round, 2026-12-27,** designer, settling user testing (U) and code review (R) of the first build. The
texts and sizes are in the sections above.
- **U1, and R's note on 320 wide:** the countdown is smaller from 10 hours, the hand stops at the ring's edge,
  and on a clock-change night the center drops the word `Sunset`, which `Daylight left` already implies.
  (AC-7, 10, 22)
- **U2:** the planner names the place, as `At your location`, and the fix's age. Another place is story 003.
  (AC-17)
- **U3:** the planner adds the moon's times, in Today's words. The rings of Sep 14 and 17 stay alike because
  the nights are: moonlight nearly all through both. The spare height goes to the day rows. (AC-17, 19)
- **U4:** the planner uses Today's row names; `Dark ends` is `Full dark ends`; `Moonless dark` is `Without
  moon`, so "full dark" is the only dark in the tables and always means astronomical. The engine's definition
  is unchanged. (AC-2, 4, 17, 19)
- **U5, R11:** a fix a day old, or dated in the future, is called old and tagged. A day, because a drive or a
  flight fits in one, while a day's walk moves sunrise by a minute or two. (AC-15)
- **U6:** the steps name both places the switch can be. I found no Apple page on installed web apps, and forum
  reports disagree. **Declined:** a way into the planner without a location, because there is no place to
  calculate for until story 003 adds one. (AC-14)
- **U7:** the line still takes three rows on the two change nights a year, but no longer breaks inside a
  phrase.
- **U8:** moon times leave out stretches wholly in daylight, on both screens. (AC-4)
- **U9 declined:** after midnight Today already shows the rest of the night in progress, so the planner opens
  on the next one, the date the calendar marks as today. Its title names the evening.
- **U10 declined:** the controls stay on top, as in the look Luke approved. The days, tapped most, are within
  reach.
- **U11:** a down arrow marks the month title as a control. (AC-18)
- **R7:** the thinnest arc is 6 units, which is 5.1 px at 320 wide. The widest is still 14. (AC-22)
- **R9:** with a wrong clock the planner shows no month or arrows.
- **R10:** the center adds the weekday from 24 hours up; under that, the countdown says which day. (AC-6)
- **Accepted as built:** a planner day without moonlight is spoken as `No moonlight, N% lit`, and times are
  rounded to the nearest minute, as almanacs print them.

**From the first test on a phone (2026-12-26).** The night side of the dial was hard to see in low light:
it had 1.2:1 with the background, so all four night shades are brighter in dark. Landscape puts the table
beside the dial (AC-27). Location worked in Safari but was refused to the Home Screen app.

## Questions

None.
