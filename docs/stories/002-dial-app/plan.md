# Plan: 002 Dial app

**Approach.** No UI framework: three screens, one changing once a minute. Each screen is a function
from state to HTML; `main.ts` holds the state and the events. **Vite** builds it (bundles almanac,
relative `base: './'`); Vitest already installs it.

- `src/app/`: `main.ts`, `today.ts`, `planner.ts`, `settings.ts`, `locationScreen.ts`, `dial.ts`
  (SVG, both sizes), `words.ts` (times, lengths, zone labels, phrases), `appearance.ts`, `storage.ts`, `app.css`.
- `src/sky.ts`: export `above`, so the ring reuses the engine's intervals. No other engine change.
- `src/sw.ts`, plus a small plugin in `vite.config.ts` that gives it the file list (including
  `public/`) and a content hash, the version. No Workbox.
- `public/`: manifest, icons, Barlow with its license.
- `tests/app/*.spec.ts`: Playwright on the built folder, Chromium. Pin 1.63.0, whose browser is
  installed here. `test:acceptance` runs both suites; CI installs the browser.
- README and the `CLAUDE.md` Team section: how to run it.

**Risks**
- *Full-circle arcs* vanish as SVG paths: draw circles with `pathLength` and dashes.
- *Stale now:* timers stop in sleep. Recalculate on `visibilitychange` and `pageshow`; time each tick to
  the next minute.
- *Trapped version:* cache per version, filled whole or not at all; old ones deleted on activation;
  `skipWaiting`; `updateViaCache: 'none'`; `registration.update()` on return; reload on return if the worker changed.
- *Rerendering* drops focus and closes the date picker: the tick replaces only Today's changing parts.
- *`localStorage`* can throw on access: one guarded getter with an always-failing stand-in.
- *Eviction:* call `navigator.storage.persist()`.

**Order.** words and dial (unit tests on AC-8's nights first), Today, location, planner, appearance,
offline.
