@README.md

## Team
- Stories: docs/stories/
- Default mode: deliver
- Workspace: one shared checkout
- Fast checks: `npm run check` (typecheck, unit tests)
- Integration tests: not applicable
- When to run what: `npm run check` before every PR
- Acceptance tests: tests/acceptance/, run by `npm run test:acceptance`
- Run the app: no UI yet
- Test data: fixed places, dates and time zones; tests never use the clock, the network or real GPS
- Cost guard: not applicable
- Deploy: none yet; needs Luke's approval
