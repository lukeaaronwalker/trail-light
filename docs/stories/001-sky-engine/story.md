# 001 Sky engine
Status: done
Mode: deliver   Size: story   Needs plan: yes

## Why

Luke is backpacking, often with no signal. A glance at the phone should tell him how much daylight
is left, when it gets dark and light again, and whether the moon will light the night. At home he
asks the same about the dates of a trip he is planning. The screen can only be as right as what is
under it, and the likely mistakes are quiet ones: tonight's sunset paired with the wrong sunrise,
the phone's clock used for another place, a missing event shown as a wrong one.

This story builds everything beneath the screen: the sky calculation and the saved location. It
worked if every time below matches the US Naval Observatory to the minute, whatever the phone's own
zone and with no network, and a screen can be built on it without doing any astronomy or calendar
arithmetic.

## Acceptance

Times are local to the place unless they carry an offset. `→` is an interval. Every time is within
**60 seconds** of the USNO minute shown, and every illuminated fraction within **0.02**. Interval ends that are
a window's own edge equal that edge exactly. Sources are under *Data contract*.

| Place | Latitude, longitude | Zone |
|---|---|---|
| Grand Canyon | 36.1, −112.1 | America/Phoenix |
| Yosemite | 37.75, −119.6 | America/Los_Angeles |
| Fairbanks | 64.8, −147.7 | America/Anchorage |
| Nenana | 64.8, −148.1 | America/Anchorage |
| Kotzebue | 66.9, −162.6 | America/Nome |
| Utqiagvik | 71.3, −156.8 | America/Anchorage |
| Longyearbyen | 78.2, 15.6 | Arctic/Longyearbyen |
| Fiordland | −44.7, 167.9 | Pacific/Auckland |

**AC-1 A day's events.** Given Grand Canyon, when `skyDay` is asked for 2026-10-20, then the day
runs 2026-10-20T07:00Z → 2026-10-21T07:00Z and holds:

| | rises | sets |
|---|---|---|
| horizon | 06:40 | 17:46 |
| civil | 06:14 | 18:12 |
| nautical | 05:44 | 18:42 |
| astronomical | 05:14 | 19:11 |
| moon | 14:55 | 00:52 |

and `daylight` is one interval, 06:40 → 17:46.

**AC-2 A night crosses midnight.** Given the same call, then `night` has date 2026-10-20 and holds:

| | sets (Oct 20) | rises (Oct 21) |
|---|---|---|
| horizon | 17:46 | 06:41 |
| civil | 18:12 | 06:15 |
| nautical | 18:42 | 05:45 |
| astronomical | 19:11 | 05:15 |

The moon rises at 14:55 and sets at 01:53 on Oct 21. `dark` is 18:12 → 06:15, `moonlit`
is 18:12 → 01:53, and the phase is `waxingGibbous`, 0.74 illuminated.

**AC-3 The place's zone, not the phone's.** Given Fiordland, 13 hours ahead of UTC, when `skyDay` is
asked for 2026-12-27, then the day's sunrise is 06:02 and sunset 21:36 on Dec 27, the moon sets at
09:23 and does not rise that day; the night has sunset 21:36, civil dusk 22:13, nautical dusk 23:02,
astronomical dusk 00:06 (Dec 28), then dawns at 03:33, 04:37 and 05:26 and sunrise at 06:03;
`moonlit` is 00:03 → 05:26, phase `waningGibbous`, 0.83. The results of AC-1 to AC-3 are identical
with the process `TZ` set to `UTC`, `Asia/Kolkata` and `Pacific/Auckland`, and with the system clock
set to 1999.

**AC-4 Civil days of 23 and 25 hours.** `skyDay` windows start and end at:

| Place, zone | Date | Start | End |
|---|---|---|---|
| Yosemite | 2026-03-08 | 08:00Z | next day 07:00Z (23 h) |
| Yosemite | 2026-11-01 | 07:00Z | next day 08:00Z (25 h) |
| −33.5, −70.5, America/Santiago (no midnight: 00:00 jumps to 01:00) | 2026-09-06 | 04:00Z | next day 03:00Z (23 h) |

**AC-5 A night through a clock change, with a late moonrise.** Given Yosemite, when `skyDay` is asked
for 2026-10-31, then the night's sunset is 18:01 PDT, civil dusk 18:28 PDT, moonrise 23:20 PDT, civil
dawn 05:57 PST and sunrise 06:24 PST on Nov 1. `moonlit` is 2026-11-01T06:20Z → 13:57Z.

**AC-6 Sunset after midnight belongs to the evening before.** Given Fairbanks, when `skyDay` is asked
for 2026-06-20, then the night's sunset is 00:46 and its sunrise 02:59, both on Jun 21; civil,
nautical and astronomical are `staysAbove`; `dark` and `moonlit` are empty.

**AC-7 An event twice, or never, in a civil day.**
- Nenana 2026-07-15: horizon sets at 00:02 and 23:59, rises at 03:55; `daylight` is start of day →
  00:02 and 03:55 → 23:59. The night of 07-14 has the 00:02 sunset, the night of 07-15 the 23:59 one.
- Fairbanks 2026-05-30: horizon rises at 03:38 and has no set; `daylight` is 03:38 → end of day.
- Grand Canyon 2026-11-01: the moon sets at 13:32 and has no rise.

**AC-8 A sunrise after clock noon, and a moon up all night.** Given Kotzebue, when `skyDay` is asked
for 2026-12-21, then the night's sunset is 14:39 and its sunrise 12:59 on Dec 22; `dark` is
16:43 → 10:55; the moon is `staysAbove`; `moonlit` equals `dark`; 0.96 illuminated.

**AC-9 Polar day and night, at each level.** For `night`:

| Place, date | horizon | civil | nautical | `dark` |
|---|---|---|---|---|
| Utqiagvik 2026-06-21 | staysAbove | staysAbove | staysAbove | empty |
| Utqiagvik 2026-08-01 (first sunset) | sets 02:01, rises 03:07 on Aug 2 | staysAbove | staysAbove | empty |
| Utqiagvik 2026-11-18 (last sunset) | sets 13:41, no rise | sets 16:16, rises 10:12 | sets 17:49, rises 08:38 | 16:16 → 10:12 |
| Utqiagvik 2026-12-21 | staysBelow | sets 14:54, rises 11:57 | sets 17:05, rises 09:46 | 14:54 → 11:57 |
| Longyearbyen 2026-12-21 | staysBelow | staysBelow | crosses | the whole window |

`skyDay(Utqiagvik, 2026-06-21).daylight` is the whole civil day; for 2026-12-21 it is empty.

**AC-10 Moonlight in two parts.** Given Kotzebue, when `skyDay` is asked for 2026-03-21, then the
night's civil dusk is 22:05 and civil dawn 07:48; the moon sets at 04:23 and rises at 07:00 on Mar 22;
`moonlit` is 22:05 → 04:23 and 07:00 → 07:48; phase `waxingCrescent`, 0.15.

**AC-11 Phase names.** A principal phase names exactly the one night whose window holds its instant.

| Place | Nights (evening date) → name | USNO instant |
|---|---|---|
| Grand Canyon | 10-17 → `firstQuarter`; 10-18 → `waxingGibbous` | Oct 18 09:12 MST |
| Grand Canyon | 10-24 → `waxingGibbous`; 10-25 → `full`, 1.00; 10-26 → `waningGibbous` | Oct 25 21:12 MST |
| Yosemite | 10-31 → `waningGibbous`, 0.56; 11-01 → `lastQuarter`; 11-02 → `waningCrescent` | Nov 1 12:28 PST |
| Grand Canyon | 11-07 → `waningCrescent`; 11-08 → `new`, 0.00, `moonlit` empty; 11-09 → `waxingCrescent` | Nov 9 00:02 MST |

**AC-12 Now.** `skyNow` answers:

| Place, instant (2026) | `date` | sun | moon | `night.date` |
|---|---|---|---|---|
| Grand Canyon 10-20 17:00 | 10-20 | up until 17:46 | up until 01:53, 10-21 | 10-20 |
| Grand Canyon 10-21 02:30 | 10-21 | down until 06:41 | down until 15:21 | 10-20 |
| Grand Canyon 10-21 08:00 | 10-21 | up until 17:45 | down until 15:21 | 10-21 |
| Fairbanks 06-21 00:20 | 06-21 | up until 00:46 | up until 01:32 | 06-20 |
| Kotzebue 12-21 12:30 | 12-21 | down until 12:58 | up, until `null` | 12-20 |
| Kotzebue 12-21 13:15 | 12-21 | up until 14:39 | up, until `null` | 12-21 |
| Utqiagvik 06-21 12:00 | 06-21 | up, until `null` | down until 15:01 | 06-20 |
| Utqiagvik 12-21 12:00 | 12-21 | down, until `null` | up, until `null` | 12-20 |

`night` deep-equals `skyDay(place, night.date).night`. Asked again at exactly the `until` it returned,
that body's `isUp` has flipped: an event has happened at its own instant.

**AC-13 A range of dates.** `skyDays(Yosemite, '2026-10-30', 4)` returns 10-30, 10-31, 11-01 and 11-02
in order, each deep-equal to `skyDay` for that date.

**AC-14 Bad input is refused.** Each throws a `RangeError` whose message names the bad argument:
latitude 91; longitude −181; latitude NaN; zone `Mars/Olympus`; dates `2026-02-30`, `10/20/2026`,
`1950-12-31` and `2100-01-01`; an invalid `Date` for `at`; count 0, 367 or 1.5.

**AC-15 A new fix is returned and saved.** Given geolocation reporting 36.1, −112.1, accuracy 25 m,
timestamp 2026-10-20T23:55:00Z, and the phone's zone America/Phoenix, when `locate` runs, then it
resolves to `current` with that fix and `saved: true`, and a later `savedFix` on the same storage
deep-equals the fix.

**AC-16 No new fix, one saved.** Given that saved fix, the phone's zone now America/Chicago, and
geolocation failing with code 1, 2 or 3, then `locate` resolves (never rejects) to `saved` with the
fix unchanged, its zone still America/Phoenix, and reason `denied`, `unavailable` or `timeout`.

**AC-17 No fix at all.** Given empty storage and the same failures, then `locate` resolves to `none`
with the reason, and `savedFix` returns `null`.

**AC-18 Storage that can't be trusted.** Saved text that isn't JSON, lacks a field, or holds latitude
91 or an unknown zone counts as no saved fix. If reading throws, likewise. If writing throws, `locate`
still resolves to `current`, with `saved: false`.

## Experience

**Sky functions** hold no state, so no event can arrive mid-call: the same arguments always give the
same answer. Outcomes by input: ordinary (AC-1, 2, 12), clock change (AC-4, 5), missing or repeated
event (AC-7), polar (AC-6, 8, 9), invalid (AC-14).

**Location**, by what is saved when the event arrives:

| Event | Nothing saved | A fix saved |
|---|---|---|
| App opens | `savedFix` → `null` | `savedFix` → the fix at once, before GPS answers |
| GPS answers | `current`, saved | `current`, replaces the saved one |
| GPS denied, unavailable, timed out | `none` with reason | `saved` with reason; stored fix untouched |
| Stored value is damaged | — | treated from then on as nothing saved |
| GPS answers but the write fails | `current`, `saved: false` | the same; the older fix stays stored |
| Permission prompt left open | `locate` stays pending | the same; the caller already has `savedFix` |
| Second `locate` while one is pending | each resolves on its own; the last to finish is stored | the same |
| App closed while pending | nothing stored | the older fix stays |

## Data contract

The public interface is these two modules. Instants are `Date`. How far away an event is, and how old
a fix is, are a subtraction by the caller, who has the clock.

```ts
// src/sky.ts
type CivilDate = string;                        // 'YYYY-MM-DD', as <input type="date"> gives it
interface Place { latitude: number; longitude: number; timeZone: string }
interface Interval { start: Date; end: Date }
type Crossings =                                // of one level, within one window
  | { state: 'crosses'; rises: Date[]; sets: Date[] }
  | { state: 'staysAbove' } | { state: 'staysBelow' };
interface SkyWindow {
  date: CivilDate; start: Date; end: Date;      // [start, end)
  sun: { horizon: Crossings; civil: Crossings; nautical: Crossings; astronomical: Crossings };
  moon: Crossings;
}
interface SkyDay extends SkyWindow { daylight: Interval[]; night: Night }
interface Night extends SkyWindow {
  dark: Interval[]; moonlit: Interval[];
  phase: { name: PhaseName; illuminated: number };   // 0 to 1
}
type PhaseName = 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous'
  | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent';
interface UpOrDown { isUp: boolean; until: Date | null }  // null: no change within 48 hours
interface SkyNow { date: CivilDate; sun: UpOrDown; moon: UpOrDown; night: Night }

function skyDay(place: Place, date: CivilDate): SkyDay;
function skyDays(place: Place, first: CivilDate, count: number): SkyDay[];   // count 1 to 366
function skyNow(place: Place, at: Date): SkyNow;

// src/location.ts
interface Fix extends Place { accuracyM: number; fixedAt: Date }
type FixFailure = 'denied' | 'unavailable' | 'timeout';
type Located =
  | { state: 'current'; fix: Fix; saved: boolean }
  | { state: 'saved'; fix: Fix; reason: FixFailure }
  | { state: 'none'; reason: FixFailure };
function savedFix(storage: Pick<Storage, 'getItem'>): Fix | null;
function locate(phone: {
  geolocation: Pick<Geolocation, 'getCurrentPosition'>;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  timeZone: () => string;                       // read when the fix arrives
}): Promise<Located>;
```

**Definitions**
- **Rise and set** of a sun level: the sun climbing or falling through it. `horizon`: upper limb, with
  standard refraction, on a flat sea-level horizon. `civil`, `nautical`, `astronomical`: center at
  −6°, −12°, −18°; a "rise" is that dawn and a "set" that dusk. Moon: upper limb on the same horizon.
- **State**: `crosses` when at least one crossing falls in the window (either list may be empty);
  otherwise the body stays above or below that level throughout.
- **Civil day**: from the first instant of the date in the place's zone to the first of the next.
- **Night of a date**: the window from that date's solar noon (the sun's upper transit, the first at
  or after the day's start) to the next solar noon. The sun is lowest once between them, so its sunset
  and sunrise belong together wherever the clock's midnight and noon fall.
- **`dark`**: the parts of the night's window with the sun below −6°, when walking needs a lamp or
  the moon. **`moonlit`**: the parts of `dark` with the moon up. **`daylight`**: the parts of the
  civil day with the sun above the horizon. All are in time order and clipped to their window.
- **Moonlight measure**: the length of `moonlit` against the length of `dark`, beside the illuminated
  fraction. Two facts, never one score. Illuminated is the share of the disk, not brightness: a
  half-lit moon gives roughly a tenth of a full moon's light, and cloud, trees and ridges are unknown.
- **`phase`**: `illuminated` at the middle of the night's window. The name is principal when the phase's instant
  falls in the window, otherwise the crescent or gibbous between.
- **The night in `skyNow`**: the one whose window holds `at`, or the next once that window's sunrise
  has happened. So it is tonight from this morning on, and still last night at 2 AM.

**Range:** dates 1951-01-01 to 2099-12-31. `at` may be any instant whose own date and night's date are both in it.
**Freshness:** nothing is fetched. Future local times use the time zone rules on the device.
**Source of the calculation:** `@openwaters/almanac` 0.16.0, whose contract promises 60 seconds.
**Cost:** a year of days, uncached, takes the library about half a second on a desktop-class machine.

**Source of the expected values** (independent of the library; read 2026-12-27 from the USNO
Astronomical Applications Department, which rounds to the minute):
- Sun, moon and civil twilight: `aa.usno.navy.mil/api/rstt/oneday?date=…&coords=lat,lon&tz=…`
- Nautical (task 3) and astronomical (task 4) twilight, in standard time:
  `aa.usno.navy.mil/calculated/rstt/year?ID=AA&year=2026&task=…&lat=…&lon=…&tz=…&tz_sign=-1`
- Illuminated fraction: `aa.usno.navy.mil/calculated/moon/fraction?year=2026&task=00&tz=…&tz_sign=…`,
  at local midnight, interpolated to the middle of the window where that is over an hour away.
- Clock changes: the IANA database (`zdump`).

## Out of scope

- Any screen, wording, time formatting, the offline shell, installation, deployment and CI.
- Terrain, cloud and the climber's own height. The times are for a flat horizon, and the screen must
  say so: in a canyon the sun goes behind the wall well before `sunset`.
- Choosing a place other than the phone's. The sky functions accept any `Place`; finding one's
  coordinates and zone without a network is a later story.
- Sun and moon direction or height, next full moon search, eclipses, a brightness estimate.
- Watching the position continuously. One fix per `locate`.
- Civil dates a zone skipped entirely (Samoa, 2011-12-30): past, and no trip needs them.

## Decisions

2026-12-27, designer unless noted.

- **Settled in the brief (PM):** TypeScript, almanac pinned at 0.16.0 as the only runtime dependency, pure sky
  functions, injected browser services, no invented brightness unit.
- **A night runs solar noon to solar noon.** Clock noon fails in Kotzebue in December, where sunrise
  is at 12:59 PM; the civil date fails in Fairbanks in June, where sunset is at 12:46 AM.
- **Dark starts at civil dusk,** not sunset or full night: that is when a hiker needs a light, and when
  moonlight starts to matter. Full night is still there as the astronomical level.
- **Phase belongs to the night,** so there is one phase per date. It can differ by a day from a
  calendar: the first quarter at 9:12 AM on Oct 18 names the night of Oct 17.
- **Two windows, one shape.** Day and night both report crossings the same way, so a screen has one
  thing to learn and "never" is always explicit.
- **1951 to 2099, not almanac's 1950 to 2100,** so every date has a whole night in every zone.
- **No time zone library.** Built-in Intl is enough to find a date's first instant.
- **GPS asks for high accuracy, waits 30 seconds and accepts a fix up to 10 minutes old.** Sunrise
  moves about a minute per 20 km, so an older fix is still right; high accuracy is asked for because
  GPS is the only source without a signal. To confirm on a real iPhone with the UI story.
- **The zone is the phone's at the time of the fix.** Near a zone border with no signal the phone may
  be an hour off, and so will the times; the screen can show the zone's name.

- **2026-12-27, PM: a zone about 12 h off the longitude can skip or repeat one date a year** (a phone
  zone lagging behind travel). Accepted: every shown clock time is already wrong then. The UI must show
  the zone's name.
- **2026-12-27, PM: the small CI workflow is in scope,** because the story's checks need to run on its PR.
- **2026-12-27, PM: a new fix that no sky can be calculated from counts as no fix** (reason
  `unavailable`), so the last good one is used, as AC-18 already treats an unusable saved fix.

## Questions

None.
