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

## Phase 11 · Performance optimization

**Status** Completed on 2026-12-06.

- Pushed the completed Phase 10 baseline as `b9a008a` on GitHub `main` before starting this phase.
- Deferred browser schema initialization and chart data tables, reused trend rendering and date formatters, and removed the duplicate profile request during session creation and restoration.
- Projected paginated workout summaries in MongoDB, bounded goal pagination, and aggregated current maximum loads with the existing evidence and tie rules.
- Added a two-minute, 32-entry overview cache tied to the active owner's evidence revision and query. Workout changes refresh results.
- Measured the same 2,600-workout fixture before and after. Landing JavaScript dropped from 497,985 to 403,687 bytes. Median dashboard readiness measured 2.84 seconds before and 1.37 seconds after in fresh Chromium contexts with a warmed API.
- Passed TypeScript, lint, formatting, the production build, 51 Vitest tests, nine Chromium tests, and the compiled performance and browser-policy checks.

## Phase 12 · Comprehensive testing

**Status** Completed on 2026-12-06.

- Added tests for shared workout measurements, day boundaries, accessible training components, and real API behavior against an unseeded MongoDB database.
- Added a browser journey from registration through sign-out. One completed set produced 500 kg·reps in the dashboard and analytics and 50% progress toward a two-workout goal. Verified mobile controls, real sign-in, keyboard focus restoration, and signed-out access protection.
- Fixed the account menu accessible name, development reloads during session refresh, and stale template form defaults after saving. Preserved owner-scoped queries and session rotation.
- Passed lint, formatting, TypeScript, the production build, 60 Vitest tests, 11 Chromium tests in each app mode, and three targeted Firefox tests against the compiled app. Reran the affected compiled Chromium checks after the final test changes.

### Phase 12 files

| Area | Work |
| --- | --- |
| New tests | `shared/test/workouts.test.ts`, `server/test/calendar.test.ts`, `server/test/empty-database.test.ts`, `client/test/training-components.test.tsx`, and `tests/e2e/journey.spec.ts`. Updated `tests/e2e/account-settings.spec.ts` to use workspace links. |
| Test and build configuration | `vitest.config.ts`, `playwright.config.ts`, `package.json`, `package-lock.json`, and `client/vite.config.ts`. |
| Client fixes | `client/src/workspace/shell.tsx`, `client/src/planning/api.ts`, `client/src/planning/keys.ts`, and `client/src/planning/template-editor.tsx`. |
| Project memory | `README.md`, `PROJECT_CONTEXT.md`, `IMPLEMENTATION_PLAN.md`, `PROGRESS.md`, `TEST_REPORT.md`, `DESIGN_SYSTEM.md`, `KNOWN_ISSUES.md`, and `CHANGELOG.md`. |

## Phase 13 · DevOps and deployment preparation

**Status** Completed on 2026-12-06.

- Added a digest-pinned multi-stage production image, loopback Compose stack with a persistent replica set, and an environment template. The container serves the built UI and API as a non-root user.
- Added read-only GitHub Actions jobs for locked installs, lint, formatting, TypeScript, database-backed tests, compiled browsers, production builds, and a Compose smoke check.
- Documented database access, release checks, log handling, health probes, backup, restore, and rollback in the deployment runbook.
- Verified Linux builds and Compose in a disposable WSL environment. Rehearsed database interruption and recovery, restored a MongoDB archive, and ran the previous image against the original database. Verified the same completed workout, 500 kg·reps, and owner isolation.
- Passed the native build and source checks, all 60 Vitest tests, 11 compiled Chromium tests, three compiled Firefox checks, and local workflow validation.

### Phase 13 files

| Area | Work |
| --- | --- |
| Delivery | Added `Dockerfile`, `.dockerignore`, `compose.yaml`, `.env.production.example`, and `.github/workflows/ci.yml`. Updated `.gitignore`. |
| Regression | Updated `tests/e2e/account-settings.spec.ts` to enter the email only after the recovery form loads. |
| Project memory | Added `docs/DEPLOYMENT.md` and updated `README.md`, `ARCHITECTURE.md`, `PROJECT_CONTEXT.md`, `IMPLEMENTATION_PLAN.md`, `PROGRESS.md`, `KNOWN_ISSUES.md`, `CHANGELOG.md`, and `TEST_REPORT.md`. |

## Phase 14 · Final production audit and portfolio readiness

**Status** Completed locally on 2026-12-07.

- Checked dependencies, production module reachability, logging, and the 46 implemented OpenAPI method and path pairs. Verified analytics against synthetic sets and exercised owner isolation with a second account.
- Added an explicit, transaction-backed production reference import. Verified 59 inserts into a fresh fixture database and zero on a repeat. A regression checks catalog and private-row integrity.
- Fixed starter button accessible names. Audited reflow on 14 signed-in views at 320 CSS px and ran expanded axe, keyboard focus, and navigation checks.
- Rewrote the portfolio README and captured the landing page, dashboard, and mobile workout editor from the running compiled app.
- Passed lint, formatting, TypeScript, the build, 61 Vitest tests, and all 11 browser workflows on Chromium, Firefox, and Windows Playwright WebKit across the documented runs.

### Phase 14 files

| Area | Work |
| --- | --- |
| Portfolio | Rewrote `README.md`. Added `docs/screenshots/landing.png`, `docs/screenshots/dashboard.png`, and `docs/screenshots/mobile-workout.png`. |
| Catalog | Updated `server/src/exercises/catalog.ts`, `seed.ts`, and `seed-cli.ts`, plus their fixture and profiling call sites. Updated `server/test/exercises.test.ts` with the reference-import regression. |
| Browser verification | Updated `client/src/planning/templates.tsx`, `playwright.config.ts`, and the auth, account settings, and planning browser specs. |
| Project memory | Updated `ARCHITECTURE.md`, `CHANGELOG.md`, `DATABASE_SCHEMA.md`, `DESIGN_SYSTEM.md`, `IMPLEMENTATION_PLAN.md`, `KNOWN_ISSUES.md`, `PROJECT_CONTEXT.md`, `PROGRESS.md`, `TEST_REPORT.md`, and `docs/DEPLOYMENT.md`. |

## Phase 15 · Explore & Learn Foundation, Favorites & Media Components

**Status** Completed locally on 2026-12-23 (unit/component checks, lint, format, typecheck, and production build passed; MongoDB-backed API/E2E checks skipped without `REPMETRICS_TEST_MONGODB_URI`).

- Added additive, backward-compatible learning, yoga, media, and video fields to `@repmetrics/shared` and the `exercises` Mongoose model (plus `library`, `trainingType`, `movementPattern`, `sanskritName` search, and `sort` on `GET /exercises`).
- Added internal `role` (`user` | `admin`, default `user`) on the `users` model as the foundation for future RBAC content management.
- Added the owner-scoped `userFavorites` collection and `/api/v1/favorites` endpoints (`GET /favorites`, `GET /favorites/ids`, `POST /favorites`, `DELETE /favorites/:exerciseId`), wired into account deletion cleanup.
- Updated Helmet CSP to allowlist `https://upload.wikimedia.org` for verified Creative Commons images and `https://www.youtube-nocookie.com` for privacy-enhanced click-to-load video embeds (zero wildcards).
- Built reusable `ExerciseMediaGallery`, `ExerciseVideoPlayer`, `FavoriteButton`, and `AddToWorkoutButton` components under `client/src/learning/`.
- Added **Explore & Learn** (`/app/explore`) and **Saved Exercises** (`/app/explore/saved`) routes and sidebar navigation. Upgraded the Exercise Library (library tabs, sort, training type filter, favorite & add-to-workout card actions) and Exercise Detail pages (media gallery, video facade, conditional rich form sections).

### Phase 15 files

| Area | Created or updated files |
| --- | --- |
| Shared | `shared/src/exercises.ts`, `shared/src/learning.ts`, `shared/src/index.ts`, `shared/test/learning.test.ts` |
| Server | `server/src/http-policy.ts`, `server/src/auth/models.ts`, `server/src/auth/deletion.ts`, `server/src/exercises/model.ts`, `server/src/exercises/service.ts`, `server/src/learning/favorites.ts`, `server/src/app.ts`, `server/src/index.ts`, `server/test/favorites.test.ts` |
| Client | `client/src/learning/api.ts`, `client/src/learning/media.tsx`, `client/src/learning/video.tsx`, `client/src/learning/actions.tsx`, `client/src/learning/explore.tsx`, `client/src/learning/saved.tsx`, `client/src/exercises/labels.ts`, `client/src/exercises/library.tsx`, `client/src/exercises/detail.tsx`, `client/src/workspace/shell.tsx`, `client/src/routes.tsx`, `client/test/learning-components.test.tsx` |

## Phase 16 · Enriched Bodyweight & Gym Libraries

**Status** Completed locally on 2026-12-23 (format, typecheck, lint, unit/component/catalog tests, and production build passed; MongoDB-backed API/E2E checks skipped without `REPMETRICS_TEST_MONGODB_URI`).

- Expanded `equipmentOptions` in `@repmetrics/shared` and labels with `smith_machine`, `medicine_ball`, `suspension_trainer`, and `exercise_ball` (17 equipment types total).
- Enriched all **59** original catalog exercises (`server/src/exercises/catalog-enrichment.ts`) with `slug`, `library`, `trainingType`, `movementPattern`, `description`, `breathing`, `benefits`, `commonMistakes`, `safetyNotes`, `modifications`, and `progressions` while keeping every original `catalogKey` and core classification intact.
- Added **67** new exercises across `server/src/exercises/catalog-bodyweight.ts` and `server/src/exercises/catalog-gym.ts`, bringing the catalog to **126 unique exercises** (**53** Bodyweight / No-Equipment, **73** Gym Equipment).
- Added transactional, non-destructive `--enrich-reference` mode to `server/src/exercises/seed.ts` and `seed-cli.ts` to add learning fields to existing catalog rows and insert new exercises without touching user/custom data or core IDs.
- Enhanced the Exercise Library UI with dynamic category headings (`No equipment`, `Gym equipment`, `Yoga & flexibility`) and a `Movement pattern` filter.
- Synced `docs/openapi.yaml` with the Phase 15 `/favorites` routes, new `/exercises` query parameters (`library`, `trainingType`, `movementPattern`, `sort`), and the 4 new `ExerciseEquipment` values.

### Phase 16 files

| Area | Created or updated files |
| --- | --- |
| Shared & OpenAPI | `shared/src/exercises.ts`, `docs/openapi.yaml` |
| Server | `server/src/exercises/catalog-enrichment.ts`, `server/src/exercises/catalog-bodyweight.ts`, `server/src/exercises/catalog-gym.ts`, `server/src/exercises/catalog.ts`, `server/src/exercises/seed.ts`, `server/src/exercises/seed-cli.ts`, `server/test/exercises.test.ts` |
| Client | `client/src/exercises/labels.ts`, `client/src/exercises/library.tsx` |

## Phase 17 · Complete Yoga & Pranayama Library

**Status** Completed locally on 2026-12-23 (format, typecheck, lint, unit/component/catalog/yoga tests, and production build passed; MongoDB-backed API/E2E checks skipped without `REPMETRICS_TEST_MONGODB_URI`).

- Added shared yoga routine contracts (`shared/src/yoga.ts`) exported from `@repmetrics/shared`.
- Authored **37** unique Yoga & Pranayama catalog entries (`server/src/exercises/catalog-yoga.ts`), bringing the total catalog to **163 unique entries** (**53** Bodyweight, **73** Gym, **37** Yoga/Pranayama) — all typed as `timed` (excluded from strength volume) with Sanskrit & English names, alignment cues, hold defaults, flexibility demand, counterposes, modifications, and clear safety warnings on advanced inversions (`Sarvangasana`, `Sirsasana`, `Pincha Mayurasana`) and `Kapalabhati`.
- Built **10** ready-to-follow Yoga Routines (`server/src/yoga/routines-catalog.ts`), `yogaRoutines` MongoDB collection, seed import wired into `seed-cli.ts`, and authenticated endpoints (`GET /yoga/poses`, `GET /yoga/routines`, `GET /yoga/routines/:routineKey`) in `server/src/yoga/service.ts` with graceful catalog fallback before seeding.
- Built the dedicated **Yoga & Mindfulness Hub** (`/app/yoga`) with *All poses*, *Pranayama & breath*, *Inversions*, and *10 Routines* tabs, Sanskrit + English search, and **Yoga Routine Detail** pages (`/app/yoga/routines/:routineKey`). Linked Explore & Learn's Yoga card straight to `/app/yoga`.
- Added `server/test/yoga.test.ts` validating all 37 poses/pranayama guides, inversion/breath precautions, and all 10 routine step `poseKey` references. Synced `docs/openapi.yaml`, `API_CONTRACT.md`, and `DATABASE_SCHEMA.md`.

### Phase 17 files

| Area | Created or updated files |
| --- | --- |
| Shared & OpenAPI | `shared/src/yoga.ts`, `shared/src/index.ts`, `docs/openapi.yaml`, `API_CONTRACT.md`, `DATABASE_SCHEMA.md` |
| Server | `server/src/exercises/catalog-yoga.ts`, `server/src/exercises/catalog.ts`, `server/src/exercises/seed-cli.ts`, `server/src/yoga/routines-catalog.ts`, `server/src/yoga/service.ts`, `server/src/app.ts`, `server/src/index.ts`, `server/test/yoga.test.ts` |
| Client | `client/src/yoga/api.ts`, `client/src/yoga/library.tsx`, `client/src/yoga/routine-detail.tsx`, `client/src/learning/explore.tsx`, `client/src/routes.tsx` |

## Phase 18 · Verified Media & Video Sourcing Pass

**Status** Completed locally on 2026-12-23 (format, typecheck, lint, unit/component/catalog/yoga/media tests, and production build passed; MongoDB-backed API/E2E checks skipped without `REPMETRICS_TEST_MONGODB_URI`).

- Verified **44** open-license (CC / Public Domain) Wikimedia Commons images via the Wikipedia/Wikimedia APIs (with exact `sourceUrl`, `attribution`, `license`, and `HTTP 200` check; removed non-exact shared lead images like `side-plank` / `wide-push-up` / `barbell-hip-thrust` / `supta-baddha-konasana`).
- Verified **3** live embeddable YouTube educational demonstrations via YouTube's official oEmbed endpoint (`push-up`, `barbell-bench-press`, `bodyweight-squat`), rejecting 404/unverified search results rather than inventing IDs.
- Stored verified media cleanly in `server/src/exercises/catalog-media.ts`, wired into `catalog.ts` and `seed.ts` (`--enrich-reference`), and updated Helmet CSP explicitly without wildcards to allow `https://upload.wikimedia.org` and `https://thumb.wikimedia.org`.
- Added lazy-loaded `ExerciseThumbnail` previews with error fallback on Exercise Library, Yoga Library, and Saved Exercises cards.
- Added `server/test/media.test.ts` enforcing catalog-key integrity, allowlisted HTTPS origins, open licenses, and valid YouTube URLs/IDs.

### Phase 18 files

| Area | Created or updated files |
| --- | --- |
| Server | `server/src/exercises/catalog-media.ts`, `server/src/exercises/catalog.ts`, `server/src/exercises/seed.ts`, `server/src/http-policy.ts`, `server/test/favorites.test.ts`, `server/test/media.test.ts` |
| Client | `client/src/learning/media.tsx`, `client/src/exercises/library.tsx`, `client/src/yoga/library.tsx`, `client/src/learning/saved.tsx` |

## Phase 19 · Guided Workout Mode & Guided Yoga Mode

**Status** Completed locally on 2026-12-23 (format, typecheck, lint, unit/component/catalog/yoga/media tests, and production build passed; MongoDB-backed API/E2E checks skipped without `REPMETRICS_TEST_MONGODB_URI`).

- Added optional, backward-compatible `side` (`left` | `right` | `both`) on workout sets and `workoutType` (`strength` | `yoga` | `mobility`) on workouts across `@repmetrics/shared/workouts`, Mongoose `workouts` schema, and `server/src/workouts/service.ts`.
- Built **Guided Training Mode** (`client/src/workouts/guided.tsx`, `/app/workouts/active/guided`): single-exercise focus with progress bar, `ExerciseMediaGallery`, collapsible video & form cues, thumb-friendly set logging (with unilateral L/R/Both selector), quick-preset rest timer with pause/resume, Prev/Next navigation, and real workout completion.
- Built **Guided Yoga Mode** (`client/src/yoga/guided.tsx`, `/app/yoga/routines/:routineKey/practice`): pose visuals, large tabular hold countdown timer, automatic Left/Right switching on `sides: "each"`, Pause/Resume/Restart, breathing & transition cues, next-pose preview, and **"Complete & log session"** saving real completed `workoutType: "yoga"` timed sessions (excluded from strength volume).
- Linked **Guided mode** from the active workout editor and **Start guided practice** from every Yoga Routine Detail page. Updated `shared/test/workouts.test.ts`, `API_CONTRACT.md`, and `DATABASE_SCHEMA.md`.

### Phase 19 files

| Area | Created or updated files |
| --- | --- |
| Shared & Docs | `shared/src/workouts.ts`, `shared/test/workouts.test.ts`, `API_CONTRACT.md`, `DATABASE_SCHEMA.md` |
| Server | `server/src/workouts/models.ts`, `server/src/workouts/service.ts` |
| Client | `client/src/workouts/api.ts`, `client/src/workouts/editor.tsx`, `client/src/workouts/guided.tsx`, `client/src/yoga/routine-detail.tsx`, `client/src/yoga/guided.tsx`, `client/src/routes.tsx` |

## Phase 20 · Training Plans, Yoga Analytics & Admin CMS

**Status** Completed locally on 2026-12-23 (typecheck, lint, format, unit/component/catalog/yoga/media/plans tests, and production build passed; MongoDB-backed API/E2E checks skipped without `REPMETRICS_TEST_MONGODB_URI`).

- Authored **18** starter training plans (`server/src/plans/catalog.ts`) across Home (5), Gym (7), and Yoga (6) with every `exerciseKey` and `routineKey` verified against the real catalogs.
- Added `trainingPlans` collection (purged on account deletion), owner-scoped `/api/v1/plans/*` CRUD with strict Zod validation, **Training Plan Explorer** (`/app/plans`), and **Plan Detail & Editor** (`/app/plans/:planId`).
- Added `GET /api/v1/analytics/yoga` (`server/src/analytics/yoga.ts`) and the **Yoga & Mobility Practice** panel inside `/app/analytics`, reporting sessions, total timed hold duration, poses practiced, and consistency % cleanly separated from strength volume.
- Added RBAC-protected `/api/v1/admin/content/*` endpoints (`server/src/admin/content.ts`) checking `users.role === "admin"` in MongoDB (fixed async Express 5 error propagation caught by our test!) and the Admin Content CMS page (`/app/admin/content`).
- Added `server/test/plans.test.ts` (2/2 passing) and synced `docs/openapi.yaml`, `API_CONTRACT.md`, and `DATABASE_SCHEMA.md`.

### Phase 20 files

| Area | Created or updated files |
| --- | --- |
| Shared & Docs | `shared/src/plans.ts`, `shared/src/index.ts`, `docs/openapi.yaml`, `API_CONTRACT.md`, `DATABASE_SCHEMA.md` |
| Server | `server/src/plans/catalog.ts`, `server/src/plans/service.ts`, `server/src/analytics/yoga.ts`, `server/src/admin/content.ts`, `server/src/auth/deletion.ts`, `server/src/app.ts`, `server/src/index.ts`, `server/test/plans.test.ts` |
| Client | `client/src/plans/pages.tsx`, `client/src/analytics/yoga-panel.tsx`, `client/src/analytics/pages.tsx`, `client/src/admin/content.tsx`, `client/src/workspace/shell.tsx`, `client/src/routes.tsx` |

## Phase 21 · Final QA, Audit & Delivery Report

**Status** Completed locally on 2026-12-23.

- Cross-checked all Express routes in `server/src` against `docs/openapi.yaml`: **63 / 63 exact match** (zero missing, zero extra).
- Verified compiled catalog, media, routine, and plan counts: **163** exercises (**53** bodyweight, **73** gym, **37** yoga/pranayama), **44** verified Wikimedia Commons CC/Public Domain images, **3** oEmbed-verified YouTube tutorials, **10** yoga routines, and **18** starter training plans (**5** home, **7** gym, **6** yoga).
- Scanned all **41** modified/untracked files for accidental credentials/keys: **0** hits; `.env` confirmed git-ignored.
- Updated `ARCHITECTURE.md`, `README.md`, `KNOWN_ISSUES.md`, `PROGRESS.md`, `CHANGELOG.md`, and `TEST_REPORT.md`.
- Final `format:check`, `typecheck`, `lint`, and `git diff --check` passed. Phase 20's green Vitest (`15 passed, 5 skipped — 38 passed, 38 skipped`) and production build (`4.45s`) remain current since Phase 21 changed documentation only.
- Live deployment completed on 2026-12-23: pushed `0c5685c` (fixing the `--enrich-reference` `updatedAt` conflict), enriched Atlas `repmetrics` (**163** exercises: 59 enriched + 104 inserted, **10** `yogaRoutines` inserted), deployed Railway `277bf737-5d3d-45ba-95df-ec414331a70b` (`SUCCESS`), verified live HTTPS routes/CSP/auth guards, and passed **20 / 20** real-MongoDB Vitest files (**76 / 76** tests).

## Integrated Enhancement · Learning Media, YouTube Demonstrations & Guided UX (2026-12-23)

- Preserved all completed phases (0–21) and existing architecture without introducing any new phase structure.
- Upgraded `server/src/exercises/catalog-media.ts` to **100** unique verified open-license exercises (**18** bodyweight, **52** gym, **30** yoga), **62** exercises with separate `setup`/`execution` stages, **162** unique URLs (**0** duplicates), and **30** live YouTube oEmbed-verified tutorials (**7** bodyweight, **14** gym, **9** yoga).
- Added backward-compatible `thumbnailUrl`/`sourceType` fields and shared helpers (`getExerciseVideoButtonLabel`, `getExerciseVideoSearchUrl`, `getRecommendedPrescription`) so all **163** entries display **Watch Exercise Video on YouTube** or **Watch Yoga Demonstration on YouTube** (clearly distinguishing verified tutorials from search fallbacks).
- Enhanced Exercise Library, Saved Exercises, Yoga Library, Exercise/Yoga Detail, Guided Workout Mode (Pause/Resume + YouTube + prescription), Guided Yoga Mode (YouTube + pose guide link), and Admin Content CMS (coverage summary metrics).
- Blocker recorded: `image-generator` (`gemini-nano-banana-3`) returned `HTTP 503 UNAVAILABLE` (no server capacity), so no AI images were generated; **63** exercises remain without images and render honest RepMetrics placeholders.

## Remaining environment checks

- Local implementation and the portfolio audit close the planned roadmap.
- Hosted CI, TLS ingress, Atlas, live recovery delivery, and monitored recovery objectives await the target environments. Manual screen-reader and full WCAG verification remain open. See [known issues](KNOWN_ISSUES.md) and the [roadmap](IMPLEMENTATION_PLAN.md).
