# 003 Location by GPS or by hand, buttons within reach, and the dial's focus
Status: building
Mode: deliver   Size: story   Needs plan: yes

## Why

Luke checks the light with one hand while walking. Three things get in the way. The app fetches GPS by
itself each time he returns to it, and he can't turn that off. The way to ask for a fix is a line of small
gray text at the top that doesn't look like a button. And when GPS fails, as it did from the Home Screen, or
when he is asking about a trip somewhere else, he has no way to say where.

The dial also counts only to sunset or sunrise, when what often matters is the last light to walk by, or full dark for
stars.

It worked if a new location is one obvious tap under his thumb and happens only when he expects it; if he can
paste coordinates from a map or guidebook and see that place's times; if a refresh never loses the place
or his settings; and if the dial counts to the dusk and dawn he chose. Coordinates typed for one place must never pass for where he is.

## Acceptance

Story 002's faked phone, places, tolerances and names apply. "002 AC-1" means what that criterion shows.
"Asks" means a request to the phone for its location.

### GPS

**AC-1 Only on opening or on a tap.** Given a GPS fix saved at Grand Canyon, when the page loads, then the app
asks once. When the app is then hidden and shown again, the minute turns, or another screen is opened and left,
it does not ask again. Given 002 AC-1 hidden and the clock set to 2026-10-21 08:00, when it is visible again,
then within a second it shows the new time's values and `GPS fix 15h ago`, and has not asked.

**AC-2 `Update GPS` is a button that says what it is doing.** Given Today at Grand Canyon, when `Update GPS` is
tapped, then the app asks once, the button reads `Finding…` and the location line `finding you…`; tapping it
again asks nothing more. When GPS answers with Yosemite, Today shows Yosemite and `GPS fix just now`, and the
button reads `Update GPS`. When GPS fails, the place and times stay, the line ends as in 002 AC-15, and the button
reads `Update GPS`. The button keeps its size and place throughout.

**AC-3 A request cut off by leaving.** Given GPS that has not answered, when the app is hidden and shown again,
then it asks once more, and only that answer counts. This is the one time that returning asks. It asks once in all, also
when returning reloads the app for a new version, with the switch on or off.

**AC-4 Turned off.** Settings has a switch, `Find me when the app opens`, on at first. Given it is off and a fix
saved 3 hours ago, when the page loads, then Today shows that place at once with `GPS fix 3h ago`, no `finding
you…`, and the app has not asked; `Update GPS` still asks. Changing the switch asks nothing, and a request already
under way still lands.

### Coordinates

**AC-5 Entering a place.** Given a phone on America/Chicago with a GPS fix at Yosemite and the clock at 002 AC-1's
instant, when the location line on Today is tapped, then `Enter coordinates` opens with an empty field. When
`36.1, -112.1` is typed, then `Reads as 36.100° N, 112.100° W` appears below it. When `Arizona` is chosen as the time
zone and `Show this place` tapped, then Today shows 002 AC-1's times, `36.100° N, 112.100° W`, `MST, UTC−7` and
`Entered by hand` in the old-fix tag's colors. The planner shows the same place as `At 36.100° N, 112.100° W`, without
`your location`, with the same tag.

**AC-6 Common formats.** Each of these reads as `36.100° N, 112.100° W`:

| Style | Typed or pasted |
|---|---|
| Decimal degrees | `36.1, -112.1` · `36.1 -112.1` · `(36.1, -112.1)` · `36.100° N, 112.100° W` · `N 36.1 W 112.1` · `112.1W 36.1N` |
| Degrees and minutes | `36° 6.0' N, 112° 6.0' W` · `N36 06.000 W112 06.000` · `36 6.0, -112 6.0` |
| Degrees, minutes and seconds | `36° 6'  0" N, 112° 6'  0" W` · `36 6 0 N 112 6 0 W` |

Also with curly or prime marks for `'` and `"`, no spaces, lower-case letters, and spaces or a line break around it.
Without letters, latitude is first and a minus sign is south or west. `90, 180` is accepted.

**AC-7 What can't be a place is refused.** On `Show this place`, or the keyboard's return key, the form stays, what was
typed stays, the message shows under the field it is about, and focus moves to that field:

| Typed | Message |
|---|---|
| nothing · `Grand Canyon` · `36.1` · `36° 75' N, 112° 6' W` · `36.1 N, 112.1 N` · `36.1 N, -112.1 W` | `Enter latitude and longitude, like 36.100, -112.100 or 36° 6.0' N, 112° 6.0' W.` |
| `-112.1, 36.1` · `91, 0` | `Latitude comes first and goes from 90 south to 90 north.` |
| `36.1, -181` | `Longitude goes from 180 west to 180 east.` |

The message goes when that field is edited. With both fields wrong, each shows its message and focus goes to the
coordinates. `Reads as` shows only while the text is a place this table would accept.

**AC-8 The place's time zone is chosen.** The choices are, in order: the phone's own (`This phone: Chicago, UTC−5` in
AC-5); `Eastern`, `Central`, `Mountain`, `Arizona`, `Pacific`, `Alaska` and `Hawaii`; then every zone the phone knows, by
name (`America/New York, UTC−4`). Each carries its UTC offset now. Nothing is chosen at first, and submitting without one shows `Choose the time zone
there.` Given `36.1, 112.1` (no minus sign) and `Arizona`, it is refused under the time zone with `UTC−7 doesn't fit
112.100° E. Check the time zone, and the minus sign or W.` That message goes
when either field is edited. The rule is in *Data contract*.

**AC-9 An entered place stays until `Update GPS`.** Given Yosemite entered by hand and GPS that would answer Grand
Canyon, when the page loads with the switch on, then Yosemite shows, still `Entered by hand`, and the app has not asked.
When `Update GPS` is tapped, Grand Canyon replaces it with `GPS fix just now`. Had GPS failed, Yosemite would stay,
tagged, with 002 AC-15's ending. Reopening the form on an entered place shows its coordinates in decimal degrees
(`37.75, -119.6`) and the first choice in the list for its time zone.

**AC-10 A late GPS answer does not undo it.** Given GPS that has not answered, when Yosemite is entered and GPS then
answers Grand Canyon, then Yosemite stays, the button reads `Update GPS`, and Yosemite is still there after a refresh.

**AC-11 No GPS at all.** Given nothing saved, the location screen offers `Enter coordinates` in each of its states (first
run, finding, failed). Entering Grand Canyon from first run shows Today without the app ever asking.

**AC-12 Fetching coordinates from another app.** Given text in the form, when the app is hidden and shown again, then
the text and the chosen zone are still there, also when a new version is waiting or GPS has answered meanwhile.

### Kept on the phone

**AC-13 A refresh loses nothing.** Given an entered place, the switch off, `Left` and `Full dark` chosen, when
the page is reloaded with the network off, then all four are as they were. With storage refused, each still works until the
app is closed, and an entered place's line ends `can't be saved on this phone`.

**AC-14 Today's users keep their place.** A fix saved by the current version shows as a GPS fix with its age.

### Within reach

**AC-15 One bar, mirrored by hand.** Every screen's actions are in one bar at the bottom. Settings offers
`Left` and `Right` under `Handedness: which thumb the buttons sit by`, with `Right` at first; a choice moves the bar
at once, on every screen. From the thumb's edge inward:

| Screen | Bar |
|---|---|
| Today | `Update GPS` (filled), `Pick a date`, Settings |
| Planner | the month arrows, `Today` |
| Settings | `Today` (filled) |
| Enter coordinates | `Show this place` (filled), `Cancel` |
| Location screen | `Enter coordinates`, Settings; above the bar, `Use my location` or `Try again` at full width (filled) |

Previous month is left of next month for either hand. When the clock is outside the years the app covers, the planner's bar has
only `Today`. In landscape, Today with `Left` has the dial on the right and the
rest, with the bar, on the left.

**AC-16 Always there, never in the way.** At 390 × 844, 375 × 667, 320 × 568 and, on its side, 844 × 390 and 568 × 320,
for both hands, wherever the page is scrolled: the bar is whole at the bottom edge of the screen, every button in it is at
least 44 px each way, and nothing on the page is out of reach behind it when scrolled to its end or focused. 002 AC-22
(contrast, text size, fit) and AC-27 hold with the bar and on the new screen.

### Dial focus

**AC-17 The dial counts to the chosen pair.** Settings offers `Sunset and sunrise`, `Last and first light`, `Horizon gone
and back` and `Full dark` under `Dial focus: what the dial counts down to`, with the first chosen at first. A choice applies
at once. At Grand Canyon on 2026-10-20 the dial's center and the two times at its rim are:

| Focus | 17:00 | 21:30 | Rim |
|---|---|---|---|
| Sunset and sunrise | 002 AC-1 | 002 AC-2 | 5:46, 6:41 |
| Last and first light | `Last light in` / `1h 12m` / `6:12 PM` | `First light in` / `8h 45m` / `6:15 AM` | 6:12, 6:15 |
| Horizon gone and back | `Horizon gone in` / `1h 42m` / `6:42 PM` | `Horizon back in` / `8h 15m` / `5:45 AM` | 6:42, 5:45 |
| Full dark | `Full dark in` / `2h 11m` / `7:11 PM` | `Full dark ends in` / `7h 45m` / `5:15 AM` | 7:11, 5:15 |

It turns at its own dusk and dawn: with `Last and first light`, 18:00 shows `Last light in` / `12m`, 18:30 shows `First light in` /
`11h 45m`, and 06:30 the next morning shows `Last light in` / `11h 41m` / `6:11 PM`, before the sun is up. The ring, its
yellow, the moon, the hand, the table or list, the planner and the appearance are the same whatever the focus.

**AC-18 No such dusk or dawn.** When the chosen level isn't crossed in the next 48 hours, the center says so:

| Place, clock (local) | Focus | Center |
|---|---|---|
| Utqiagvik 2026-06-21 12:00 | Last and first light | `Still light` / `No dusk` / `in the next 48 hours` |
| the same | Horizon gone and back | `Horizon visible` / `No dusk` / `in the next 48 hours` |
| Fairbanks 2026-06-21 00:20 | Full dark | `Not fully dark` / `No dusk` / `in the next 48 hours` |
| Longyearbyen 2026-12-21 12:00 | Last and first light | `Light is gone` / `No dawn` / `in the next 48 hours` |

In these four the rim has no times.

## Experience

**What changes in story 002.** Everything not named here stays as it is.

| 002 | Now |
|---|---|
| AC-12 and *Events*: returning to the app asks for a fix | It doesn't (AC-1), except after an unanswered request (AC-3) |
| AC-15 and *Events*: opening asks for a fix | Only with the switch on and a GPS place (AC-4, AC-9) |
| The location line is the button for a new fix | `Update GPS` is; the line opens `Enter coordinates` and carries a pencil |
| *Events*: a second request while one is pending | Can't be made (AC-2). Only the latest answer counts, as before (AC-3) |
| AC-13, 14: the location screen has one way on | It adds `Enter coordinates` (AC-11) |
| AC-17: `At your location, …` | For a GPS fix only (AC-5) |
| AC-18, `U10 declined`: controls on top | In the bar. The month title stays on top and still opens the date picker, which is for far-off months |
| *What Today says*, center; the rim's sunset and sunrise | The chosen focus's (AC-17, AC-18). The dial's spoken name gives the same two |
| Settings and `Today` buttons in the headers | In the bar. The flat-horizon note is one line above Today's |

**Which actions are frequent:** a new fix, opening the planner, stepping months, going back to Today. Those, and
each form's submit, are in the bar. Entering coordinates, the date picker and settings' own choices are not
frequent and stay where they are read. The planner's days are in the middle of the screen, as before.

**Look:** `proposed-look.png`, with 002's colors and font. A filled button uses 002's `button` colors, with an
outline in the text color in dark so it stands out; the others are outlined in `lines`. `Update GPS` and `Use my
location` carry a target icon.

**Settings,** in order: Location, Handedness, Dial focus, Appearance, Offline, About. The last three focuses add `Civil dusk and
dawn`, `Nautical dusk and dawn` and `Astronomical dusk and dawn` in small text. Dial focus and Handedness are the same control
as Appearance: a named group, one choice, applied at once and kept.

**The dial's focus.** 002's rules for countdowns, weekdays, zones and `noon` or `midnight` giving way apply to every focus. A
twilight's name is in the center's first line, so its third is the time alone. Near the poles `Horizon gone` and `Fully dark`,
with `No dawn`, complete AC-18's set. The rim belongs to the night drawn, which changes at sunrise as before; between a
twilight's dawn and sunrise the center already counts to the next dusk, so the two can differ by a few minutes. Two rim times that would overlap are
moved apart along the rim until both can be read.

**Enter coordinates.** One text field, labeled `Latitude, longitude`, with autocorrect off; the phone's own list for `Time zone
there`. Cancel goes back to where it was opened from.

| Event while the form is open | Outcome |
|---|---|
| GPS answers or fails | The form is untouched. Cancel then shows what GPS brought: Today, or the location screen |
| `Show this place` | The place is saved, and Today opens on it. Any pending request's answer is dropped (AC-10) |
| Minute turns, theme turns | Text, chosen zone and focus stay |
| Hidden and shown again | The form stays (AC-12); a pending request is asked again (AC-3); a waiting version is used the next time the app is opened, or returned to on another screen |
| Page reloaded, or closed by the phone | Opens on Today; what was typed but not shown is gone |

**The place on screen × events.** "GPS" is a place from a fix, "entered" one typed in.

| | none (location screen) | GPS | entered |
|---|---|---|---|
| Page loads, switch on | waits for a tap | shows it and asks | shows it |
| Page loads, switch off | waits for a tap | shows it | shows it |
| Returned to, nothing pending | nothing | time moves on | time moves on |
| Fix lands | Today | replaces it | replaces it |
| Fix fails | 002 AC-14 | stays; line says why | stays; line says why |
| Place entered | Today | replaces it | replaces it |

An app that reloads itself for a new version counts as a page load, and asks again for an unanswered request (AC-3).

An entered place has no age: `Entered by hand` takes the place of `GPS fix …`, always in the tag, because it is never
known to be where the phone is. `Time of day` follows the sun at the place shown, entered or not.

## Data contract

No source beyond story 001's. One place is kept, as now, and the latest replaces it.
- **Stored on the phone:** the place (latitude, longitude, zone, and whether GPS or hand; for GPS
  also when it was fixed and its accuracy), the appearance, the switch, the hand and the dial focus. A stored place that doesn't say which is GPS.
  An unreadable switch counts as on, an unreadable hand as `Right`,
  an unreadable focus as `Sunset and sunrise`.
- **The focus's countdown** is to the next crossing of story 001's level (civil, nautical or astronomical) after now, within 48
  hours, found the same way as its `sun.until`; not from the night's window, which may hold only the last one.
- **Precision:** coordinates are kept as typed and shown to 3 decimals.
- **Reading coordinates:** two groups of one, two or three numbers, equally long: degrees, then minutes, then seconds. Only
  the last number of a group may have a decimal point; minutes and seconds are under 60. Letters, when present, are on both, one of N/S and
  one of E/W, in either order, and then neither has a minus sign.
- **Zone fit:** the zone's UTC offset now and longitude ÷ 15 are at most 4 hours apart, counted round the 24-hour clock.
  It catches a missing minus sign in the Americas, not a neighboring zone.

## Out of scope

- A saved list of places, names for them, search by name, a map. This story is the part of 002's "a place other than
  here" that shows one place at a time; the list is a later story.
- UTM and MGRS (Q5), codes and map links.
- Following the location as it moves, and any reminder that a fix is old beyond 002's tag.
- A fix button in the planner.
- Changing the dial's focus from the dial itself, and a focus on the moon.

## Decisions

2026-12-27, product owner:
- **Q1, the place and all settings are kept in the phone's local storage, not cookies.** The browser sends cookies to the web
  host with every request, which would take the location off the phone (002 AC-24). (AC-13)
- **Q2, the time zone of an entered place is picked from a list,** the phone's own first, nothing preselected. The lookup from
  coordinates was wrong near zone borders and would double the app's code. (AC-8)
- **Q3, an entered place stays until `Update GPS`,** also with the switch on. The tag is there for a place forgotten. (AC-9)
- **Q4, the layout is approved** as in `proposed-look.png` of commit fba0413: one bar, mirrored by hand, with the coordinates at the
  top opening `Enter coordinates`. The picture has since gained only the dial focus. (AC-15)
- **Added: "let the user toggle between sunrise/set and the three dawn/dusks in settings as the dial focus."** (AC-17, 18)

- **Q5, latitude and longitude only,** in decimal degrees, degrees and minutes, or degrees, minutes and seconds. Not UTM or MGRS. (AC-6)
- **Q6, the dial's focus changes the countdown and the rim times.** The ring's colors stay, so yellow always means the sun is up. (AC-17)
- **Returning to an app still in memory does not ask GPS,** accepted knowing that the old place then shows, with its age, until
  `Update GPS` is tapped. (AC-1)

2026-12-27, designer:
- **The dial's focus** uses the names in Today's table, with the astronomers' terms beside them, so one thing has one name.
- **"GPS only fetches on page load or when the user actions it" is a requirement,** not a description: today the
  app also asks on every return.
- **An unanswered request is asked again on return,** because a phone may drop it while the app is hidden, which would
  leave `Finding…` up for good.
- **The form is a screen, not a pop-up:** it uses the same bar as the rest, and the return key submits because an iPhone's
  keyboard covers the bar.
- **One text field, not two:** coordinates are copied as a pair.
- **A waiting version doesn't reload an open form.** Leaving to copy coordinates and returning is the form's main use,
  and the reload would wipe it.
- **A reload for a new version carries an unanswered request over,** else with the switch off a tapped `Update GPS` would be
  lost without a word. (AC-3)
- **The time a place was entered is not kept,** since nothing shows it.
- **A misfit between place and zone clears when either is edited,** since the mistake is usually in the coordinates. (AC-8)
- **Rim times can now fall close together,** as full dark's do in a northern June, so they are moved apart.
- **Size:** one PR is just possible and the product owner asked for it whole. If review shows it is too big, it splits
  in three, in this order: GPS rule, settings and bar (AC-1 to 4, 13 to 16); dial focus (AC-17, 18); coordinates.
- **Test data:** the pre-push check refuses degrees, minutes and seconds written with single spaces or none, so examples
  use two spaces, and a test of the closed-up form must build its text.

2026-12-27, PM:
- **A prefilled time zone belongs to the prefilled coordinates.** When a reopened form's coordinates come to read as another
  place, the zone returns to unchosen, so that nothing is preselected for a new place; a zone picked after that edit stays.
  The same place, also written differently, keeps its zone. (AC-8, AC-9)

## Questions

None.
