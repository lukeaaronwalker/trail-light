@README.md

## Team
- Stories: docs/stories/
- Default mode: deliver
- Workspace: one shared checkout
- Fast checks: `npm run check` (typecheck, unit tests)
- Integration tests: not applicable
- When to run what: `npm run check` and `npm run test:acceptance` before every PR; CI runs both
- Acceptance tests: tests/acceptance/, run by `npm run test:acceptance`
- Run the app: `npm run dev` (no service worker), or `npm run build && npm run preview` for the built app at http://localhost:4173/. Browser tests fake the clock, GPS and zone; `CHROMIUM_PATH` runs them on an installed Chromium
- Test data: fixed places, dates and time zones; tests never use the clock, the network or real GPS
- Cost guard: not applicable
- Deploy: none yet; needs Luke's approval
