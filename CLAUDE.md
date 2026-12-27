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
- Deploy: merging to main publishes to https://lukeaaronwalker.github.io/trail-light/ once CI passes, so Luke's merge is the approval

## This repository is public

Everything pushed can be read by anyone, on any branch and in every old commit, and so can pull requests,
comments and CI logs.

- **Never publish private information:** emails, phone numbers, addresses, health, money or trip plans, or
  where anyone lives or is. The GitHub username is fine. Examples use well-known trail places, to three decimals.
- **Run `npm install` in every clone.** It turns on the pre-push hook (`npm run check:private`). Never skip it
  with `--no-verify`.
- The check knows shapes, not meaning. Read the diff, screenshots and pull request text before publishing them.
