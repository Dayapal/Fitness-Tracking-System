# Changelog

## 2026-12-07 · Phase 14

- Added an explicit production reference-catalog import that inserts missing shared exercises in one transaction and preserves existing records.
- Corrected the accessible names of starter-copy buttons and added WebKit as a selectable browser test engine.
- Finished the portfolio README with screenshots of the compiled app and documented the final release audit.

## 2026-12-06 · Phase 13

- Added a multi-stage production image and a local Compose stack with a private, persistent MongoDB replica set.
- Added GitHub Actions jobs for the locked install, lint, types, tests, production build, and container health checks.
- Added production environment settings and a runbook for database setup, releases, monitoring, backup, restore, and rollback.

## 2026-12-06 · Phase 12

- Added regression coverage for empty databases, workout measurement contracts, calendar boundaries, and accessible training components.
- Added a registration-through-sign-out browser journey and automated accessibility checks. The account-menu button now includes its visible initials in its accessible name.
- Added Playwright options for the compiled same-origin app and Firefox.
- Pre-bundled lazy-route dependencies at Vite startup to reduce development page reloads.
- Reopened templates now use the saved revision and field values even while a detail refetch is pending.

## 2026-12-06 · Phase 11

- Deferred schema initialization and chart table rendering and removed the redundant post-authentication profile request.
- Projected workout summaries in MongoDB, bounded goal page reads, and moved current maximum-load selection into the aggregation pipeline.
- Reused computed overview results by owner and evidence revision. Added a repeatable loopback benchmark for API timings, Chromium resources, and query plans.

## 2026-12-06 · Phase 10

- Added early browser-origin checks, a stricter content policy, and bounded HTTP request receipt.
- Added normalized-account login throttling, explicit proxy trust, canonical JWT key validation, and access-token age and lifetime checks.
- Added defensive regressions for private API access, rate limits, request parsing, headers, and request-log redaction.

## 2026-12-06 · Phase 9

- Added display-name editing, password change, and password recovery with an optional verified sender.
- Added CSV workout and JSON account downloads and password-confirmed account deletion with resumable cleanup.
- Expanded workout history search to include exercise names saved with completed workouts.

## 2026-12-06 · Phase 8

- Added saved workout templates, folder filtering, exercise ordering, default sets, and seven editable catalog-backed starters.
- Added goal windows, six goal types, dashboard progress, and historical statuses based on completed workouts.
- Added achievement history with unique record, goal, and consistency awards and links to source workouts.

## 2026-12-06 · Phase 7

- Added a dashboard with real training totals, personal records, streaks, recent workouts, and period comparisons.
- Added Chart.js views for volume, frequency, strength, and muscle distribution. Added a keyboard-operable workout heatmap and source links.
- Added date filters shared by the analytics and calendar views, preferred-unit formatting, and accessible chart tables.

## 2026-12-06 · Phase 6

- Added authenticated analytics APIs for training volume, frequency, duration, strength, muscles, and activity with time zone-aware date filters and prior-period comparisons.
- Added personal record history, current best performances, exercise and set provenance, and deliberate tie handling.
- Added deterministic MongoDB fixtures and verified that finished workout edits and deletions change the next analytics response.

## 2026-12-06 · Phase 5

- Added resumable workout drafts, weighted, assisted, bodyweight, and timed sets, workout notes, effort ratings, and an elapsed-time rest timer.
- Added history with search and calendar filters, previous exercise performance, editing, duplication, and confirmed deletion.
- Added owner-scoped workout revisions, transactional request receipts, exercise snapshots, and evidence revision updates for completed workout changes.

## 2026-12-05 · Phase 4

- Added the exercise library, name search, combined filters, cursor pagination, and exercise details.
- Added a 59-entry development seed with original instructions and stable catalog IDs.
- Added private custom exercise creation, editing, and archival, with owner-scoped endpoints and a read-only shared catalog.
- Added owner-scoped TanStack Query caching and MongoDB and browser regression coverage.

## 2026-12-05 · Phase 3

- Added the public landing page, original training photograph, and a separate status route.
- Added a responsive signed-in shell, desktop sidebar, mobile navigation dialog, account menu, and reusable UI components.
- Added onboarding and owner-scoped persistence for weight units, timezone, and appearance.
- Added route loading and error recovery, an empty dashboard state, and on-demand account and workspace bundles.

## 2026-12-05 · Phase 2

- Added registration, login, protected profile reads, refresh rotation, and logout with persistent and revocable MongoDB sessions.
- Added bcrypt hashing, short-lived signed access tokens, HTTP-only refresh cookies, origin validation, and rate limits.
- Added account forms and route guards, session restoration across reloads, and cross-tab sign-out.
- Updated the API contract and added database-backed API and browser coverage.

## 2026-12-05 · Phase 1

- Initialized Git and npm workspaces with a pinned Node.js runtime, lockfile, strict TypeScript, ESLint, and Prettier.
- Added the React and Tailwind status screen, same-origin Express delivery, and the Vite proxy.
- Added structured request logs, Zod environment validation, MongoDB connectivity, and documented liveness and readiness routes.
- Added Vitest, React Testing Library, Supertest, and Playwright coverage for the foundation.

## 2026-12-05 · Phase 0

- Documented the initial workspace and available development tools.
- Added the product scope, proposed architecture, database design, API conventions and endpoint inventory, analytics definitions, and dark/light design tokens.
- Added the phased roadmap, security and testing plans, acceptance evidence, and open risks.
