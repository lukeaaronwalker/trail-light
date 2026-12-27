# Plan: 001 Sky engine

**Approach.** Three source files:
- `src/civilTime.ts` (internal): a date's first instant in a zone, an instant's civil date, date + n,
  validation. All through `Intl.DateTimeFormat`. Search for the first instant whose local date is the
  one asked for; don't assume midnight exists.
- `src/sky.ts`: one internal function builds a `SkyWindow` for any `[start, end)`; day and night both
  call it. Another turns crossings into intervals above a level; `daylight`, `dark` and `moonlit` all
  come from it (invert, intersect).
- `src/location.ts`: imports only the `Place` type and zone validation.

Plus `package.json` (`check`, `test:acceptance`), `tsconfig.json` (strict,
`noUncheckedIndexedAccess`), vitest config, unit tests in `tests/unit/`.

**Risks**
- *`staysAbove` or `staysBelow` for twilight:* almanac's `sunAltAz` is refracted, about half a degree
  off at −6°, so don't compare it with a twilight level. Use the geometric altitude from
  `sunPosition` and `greenwichSiderealTime`; use `sunIsUp` for the horizon.
- *Moon up with no crossing:* `moonAltAz` is the center; rise and set use the upper limb. When there is
  a crossing in reach, take the state from its kind instead.
- *`skyNow` at an event's instant:* almanac windows include their start, so search for `until`
  strictly after `at`.
- *Solar noon:* `sunTransits(...)`, kind `upper`; look 25 hours past the start, since a solar day can
  exceed 24.
- *Intl cost:* reuse one formatter per zone.
- *TZ tests:* `process.env.TZ` must be set before the process starts; run the suite once per zone.

**Order.** civilTime, windows, night, now and ranges, location. Unit-test polar and clock-change
cases first; they decide the shape.
