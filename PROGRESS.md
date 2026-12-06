# Project progress

## Phase 0 · Discovery and technical planning

**Status** Completed on 2026-12-05.

- Confirmed a blank workspace at the start, with no tracked history, package manifests, environment files, application source, or tests. No parent `AGENTS.md` was found in the checked directories.
- Inventoried tools and queried npm for compatibility metadata. Windows has Node `22.21.1`, npm `10.9.4`, Git `2.48.1.windows.1`, and `mongod` `8.2.5`. The local MongoDB service is stopped. Docker and `mongosh` are unavailable on the Windows PATH. A stopped Ubuntu 22.04 WSL2 distribution is present.
- Defined functional scope, architecture, storage ownership and indexes, proposed REST contracts, analytics calculations, a responsive design system, security strategy, verification matrix, and a 15-phase roadmap.
- Created the twelve required Markdown project memory files. See the [README](README.md) for the full index and [test report](TEST_REPORT.md) for actual checks.

## Phase 1 · Project foundation

**Status** Completed on 2026-12-05.

- Initialized a local Git repository and npm workspaces for `client`, `server`, and `shared`. Pinned the Node.js and npm versions, installed dependencies, and created the lockfile.
- Added the React and Tailwind status screen, Vite development proxy, Express static hosting, Zod environment validation, structured request logs, and shared health contracts.
- Added `/api/v1/health` and `/api/v1/health/ready`, including OpenAPI entries. Verified the built frontend and API against an isolated loopback MongoDB replica set and confirmed readiness failure after database shutdown.
- Passed lint, formatting, type checks, nine Vitest tests, one Playwright test, the production build, and a clean lockfile install. See the [test report](TEST_REPORT.md) for commands and scope.

### Phase 1 files

| Area | Created files |
| --- | --- |
| Root | `.env.example`, `.gitignore`, `.node-version`, `.prettierignore`, `.prettierrc.json`, `eslint.config.mjs`, `package.json`, `package-lock.json`, `tsconfig.base.json`, `tsconfig.check.json`, `vitest.config.ts`, `playwright.config.ts` |
| Client | `client/index.html`, `client/package.json`, `client/vite.config.ts`, `client/src/App.tsx`, `client/src/main.tsx`, `client/src/styles.css`, `client/src/vite-env.d.ts`, `client/test/App.test.tsx` |
| Server | `server/package.json`, `server/tsconfig.json`, `server/scripts/init-local-mongo.mjs`, `server/src/app.ts`, `server/src/database.ts`, `server/src/env.ts`, `server/src/index.ts`, `server/src/logger.ts`, `server/test/env.test.ts`, `server/test/health.test.ts` |
| Shared, API, and end-to-end | `shared/package.json`, `shared/tsconfig.json`, `shared/src/index.ts`, `docs/openapi.yaml`, `tests/e2e/health.spec.ts` |

Updated `README.md`, `PROJECT_CONTEXT.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `PROGRESS.md`, `TEST_REPORT.md`, `KNOWN_ISSUES.md`, and `CHANGELOG.md`.

## Phase 2 · Authentication and security

**Status** Completed on 2026-12-05.

- Added the user, auth session, and refresh token collections. Registration and refresh rotation are transactional, and protected reads check the active session and account owner.
- Implemented sign-in, registration, redirect guards, session restoration, the account page, and sign-out across open tabs.
- Added origin controls, rate limits, bcrypt hashing, access-token expiry, and secure cookie policy. Updated the REST contract and OpenAPI with the five new operations.
- Passed the clean install, lint, formatting, type check, production build, 18 Vitest tests, two Chromium tests, and a same-origin smoke test of the built application. Removed the temporary test databases and stopped the workspace test instance.

### Phase 2 files

| Area | Created files |
| --- | --- |
| Server | `server/src/auth/models.ts`, `server/src/auth/routes.ts`, `server/src/auth/service.ts`, `server/src/http-error.ts`, `server/test/auth.test.ts` |
| Client and contracts | `client/src/routes.tsx`, `client/src/auth/api.ts`, `client/src/auth/pages.tsx`, `client/src/auth/session.tsx`, `shared/src/auth.ts` |
| Test setup | `tests/database.ts`, `tests/e2e/auth.spec.ts`, `tests/e2e/db-teardown.ts` |

Updated the client and server entry points, the environment schema and example, package manifests and lockfile, shared exports, Playwright configuration, existing health checks, and project documentation.

## Phase 3 · Design system and application shell

**Status** Completed on 2026-12-05.

- Added the landing page and original local WebP asset, shared UI components, responsive desktop and mobile navigation, and light, dark, and system themes.
- Added onboarding, account preferences, profile, and the dashboard's training activity empty state. Existing session behavior continues through the new routes.
- Implemented `PATCH /users/me` for strictly validated, owner-scoped preference updates with idempotent onboarding. Updated the OpenAPI description and integration tests.
- Passed lint, formatting, type checks, the production build, 19 Vitest tests, four Chromium flows, and a same-origin smoke test of the built application. Inspected the landing page and workspace visually. Removed the temporary test databases and stopped the workspace instance.

### Phase 3 files

| Area | Created files |
| --- | --- |
| Public | `client/src/public/landing.tsx`, `client/src/public/errors.tsx`, `client/src/assets/training.webp` |
| Workspace | `client/src/workspace/dashboard.tsx`, `client/src/workspace/preferences.tsx`, `client/src/workspace/shell.tsx` |
| UI | `client/src/ui/brand.tsx`, `client/src/ui/button.tsx`, `client/src/ui/card.tsx`, `client/src/ui/classes.ts`, `client/src/ui/form.tsx`, `client/src/ui/menu.tsx`, `client/src/ui/sheet.tsx`, `client/src/ui/states.tsx`, `client/src/ui/table.tsx`, `client/src/ui/theme.tsx` |
| Tests | `tests/e2e/workspace.spec.ts` |

Updated the client routes, styles, auth forms and session state, server auth routes and service, shared contracts, OpenAPI, package manifest and lockfile, API and browser tests, and project documentation.

## Phase 4 · Exercise library

**Status** Completed on 2026-12-05.

- Added 59 development exercises covering all indexed muscle groups, equipment categories, and measurement types. The opt-in seed keeps catalog IDs stable on reruns.
- Added the exercise API, scoped search and cursor pagination, and owner-only create, edit, and archive operations. The shared catalog is read-only.
- Connected the protected library and detail views, custom editor, and archive confirmation to the API and owner-scoped query cache.
- Passed lint, formatting, type checks, production build, 25 Vitest tests, five Chromium tests, and a smoke test of the seed command and built app. Cleared temporary test databases and stopped the workspace MongoDB instance.

### Phase 4 files

| Area | Created files |
| --- | --- |
| Server | `server/src/exercises/catalog.ts`, `server/src/exercises/model.ts`, `server/src/exercises/routes.ts`, `server/src/exercises/seed.ts`, `server/src/exercises/seed-cli.ts`, `server/src/exercises/service.ts`, `server/src/auth/access.ts`, `server/src/http-input.ts` |
| Client | `client/src/exercises/api.ts`, `client/src/exercises/detail.tsx`, `client/src/exercises/editor.tsx`, `client/src/exercises/labels.ts`, `client/src/exercises/library.tsx`, `client/src/exercises/scope.tsx` |
| Shared and tests | `shared/src/exercises.ts`, `server/test/exercises.test.ts`, `tests/e2e/db-setup.ts`, `tests/e2e/exercises.spec.ts` |

Updated auth and API wiring, server startup, workspace navigation, lazy routes, workspace manifests, lockfile, Playwright configuration, OpenAPI, and project documentation.

## Phase 5 · Workout tracking engine

**Status** Completed on 2026-12-06.

- Added a single resumable draft per account, a searchable exercise picker, four set measurement modes, notes, rest countdown, and recovery of pending edits after a failed save.
- Added completed workout history with title, date, and sort filters, previous exercise performance, historical editing, duplication, and confirmed deletion. The dashboard shows the three most recent completed workouts when available.
- Added owner-scoped API operations, immutable exercise snapshots, revision checks, transactional lifecycle request receipts, and changes to the owner evidence revision when completed workouts change.
- Passed lint, formatting, TypeScript, the production build, all 29 Vitest tests, all six Chromium tests, and the compiled same-origin workout smoke test.

### Phase 5 files

| Area | Work |
| --- | --- |
| Server | Added `server/src/workouts/models.ts`, `server/src/workouts/routes.ts`, and `server/src/workouts/service.ts`. Updated API startup, the user model, and exercise usage checks. |
| Client | Added `client/src/workouts` and the owner-scoped workspace query provider. Connected routes, navigation, dashboard activity, and draft storage cleanup. |
| Shared and tests | Added `shared/src/workouts.ts`, `server/test/workouts.test.ts`, and `tests/e2e/workouts.spec.ts`. Updated workspace dependencies, the lockfile, and OpenAPI. |

## Phase 6 · Analytics engine

**Status** Completed on 2026-12-06.

- Added six authenticated analytics and record routes. They return strength progression, training volume, duration, local day activity, muscle allocation, current and longest streaks, period comparisons, rolling volume, and personal record history with provenance.
- Reused the indexed workout records, Temporal date bounds, and MongoDB snapshot reads. Completed workout edits and deletions affect the next analytics response.
- Added the domain under `server/src/analytics`, Zod transport contracts in `shared/src/analytics.ts`, and deterministic regression fixtures in `server/test/analytics.test.ts`. Updated API startup, OpenAPI, and the project documentation.
- Passed lint, formatting, TypeScript, the production build, 35 Vitest tests, six Chromium flows, and a compiled same-origin smoke test for all six analytics endpoints.

## Phase 7 · Dashboard and visualizations

**Status** Completed on 2026-12-06.

- Replaced the dashboard's activity preview with six KPIs, recent sessions, interactive volume and frequency plots, strength and muscle charts, period comparisons, and a keyboard-operable heatmap. Added dedicated Analytics, Calendar, and Records routes.
- Added date presets and inclusive custom fields using the account time zone. Chart tables use preferred units and link to source workouts. Completed workout writes refresh the owner's analytics queries.
- Added the presentation under `client/src/analytics` and connected the workspace dashboard and navigation. Updated workflow tests, project documentation, the client dependency manifest, and the lockfile. Chart.js loads separately when a view has chart data.
- Passed lint, formatting, TypeScript, the production build, 35 Vitest tests, seven Chromium flows, and a compiled same-origin visual smoke test at desktop and 320 CSS px.

## Phase 8 · Templates, goals, and achievements

**Status** Completed on 2026-12-06.

- Added an owner-scoped template library with seven catalog starters, folders, ordered exercises and set defaults, and retry-safe starts into the existing workout editor.
- Added six goal types, progress on the dashboard, and goal history and management. Goal windows keep the time zone captured at creation.
- Added achievement history for personal records, goal completion, and the first 3-, 7-, 14-, and 30-day UTC streaks. Each award links to its source workout. Evidence changes update the projection and concurrent reads preserve unique awards.
- Added the planning domain under `server/src/planning` and `client/src/planning`, with shared contracts in `shared/src/planning.ts`. Updated OpenAPI and the project documentation.
- Passed lint, formatting, TypeScript, the production build, 39 Vitest tests, eight Chromium tests, and a compiled same-origin smoke test.

## Phase 9 · User settings and advanced features

**Status** Completed on 2026-12-06.

- Added editable display names and verified that weight units, time zone, and appearance persist through sign-in and reload.
- Added password change and optional email recovery. Both paths revoke existing sessions and outstanding reset tokens. The recovery request and reset flow passed with a local test sender.
- Added completed workout CSV and versioned JSON account downloads, plus completed workout search by title and saved exercise name.
- Added password-confirmed deletion, write fencing on the active account, and resumable background cleanup for all owned collections. A compiled restart test verified completion after stopping between batches.
- Passed TypeScript, lint, formatting, the production build, 44 Vitest tests, nine Chromium tests, and compiled browser and restart smoke checks.

## Phase 10 · Security hardening

**Status** Completed on 2026-12-06.

- Added same-origin request checks before JSON parsing, a stricter browser content policy, and bounded HTTP body and header receipt.
- Added an account-level login budget, opt-in trusted proxy addresses, canonical signing-key checks, and JWT age and lifetime validation. Verified Secure cookie headers and retained transactional refresh rotation.
- Reviewed owner-scoped queries, request validation, password hashing, recovery, data exports, and logs. Added regressions for cookie-only private API access, malformed input, cross-origin requests, and safe request metadata.
- Passed TypeScript, lint, formatting, the production build, 50 Vitest tests, nine Chromium tests, and a compiled Chromium smoke test under the enforced content policy. Both npm advisory audits reported zero findings.

## Next and blocked work

- Phase 11 covers performance optimization after approval.
- Actual TLS ingress, distributed rate-limit storage, Atlas, live recovery delivery, and deployment controls await their respective environments. See [known issues](KNOWN_ISSUES.md) and the [roadmap](IMPLEMENTATION_PLAN.md).
