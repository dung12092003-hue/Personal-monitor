# Verification of the Life OS upgrade

Validated on 20 October 2026 with Node.js 24.19.0.

## Automated checks

`npm run verify` passed:

- 31 tests passed, including the existing study-plan, calendar, timer and response-parsing tests.
- TypeScript completed without errors.
- The optimized Next.js 16.3.4 production build completed successfully.
- The original study-plan JSON remains unchanged; its 46 Finnish checkmarks are checked by the tests.
- The actual PostgreSQL migration was executed in PGlite. Tests checked signed-out denial, isolation between two user IDs, revision increments and competing stale saves.
- New tests cover exact cents, selected-month finance totals, legacy and invalid backups, duplicate IDs, block overlap, date boundaries, capacity accounting and local-browser record IDs.

## Browser checks

Chrome was used with the development-only device preview and synthetic activity:

- Saved a daily capacity and main outcome.
- Recorded an expense of EUR 12.50 against a EUR 100 budget; the UI showed EUR 87.50 remaining.
- Added a planned focus block; a second overlapping block was rejected.
- Saved a weekly review and a tiny habit completion.
- Started and stopped a focus timer; actual whole minutes, a marked distraction and a reflection were retained.
- Downloaded a JSON backup and reopened it in the restore review. Restore was disabled until the replacement checkbox was selected; no account data was replaced in this check.
- Inspected the dashboard and planner at a 390 px phone frame and the dashboard at an 834 px tablet frame. Their documents did not overflow horizontally. The mobile drawer opened and closed for navigation.
- Inspected the desktop dashboard without horizontal overflow.

## Checks requiring your hosting setup

The browser preview uses separate local test records, not a Supabase account.
Your Supabase project, owner account and Vercel deployment were not provisioned in this session.
Real sign-in persistence, cookie refresh and synchronization between physical devices must be confirmed after following `DEPLOY.md`.
Physical iPhone/iPad and Safari testing was not available. Browser frame checks verify responsive layout, not every device-specific behavior.
