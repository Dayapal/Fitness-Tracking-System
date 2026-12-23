# Changelog

## 2026-12-23 · Visual Exercise, YouTube & Guided Experience Enhancement

- Expanded verified open-license media in `server/src/exercises/catalog-media.ts` from **44** to **125 / 163** exercises (**29/53** bodyweight, **66/73** gym, **30/37** yoga; **70** with separate movement-stage images; **198** unique image URLs; **0** cross-exercise duplicates) using Wikimedia Commons (Everkinetic CC BY-SA 3.0 & Nina Mel CC BY 3.0) and `wger.de` (CC-BY-SA / CC-BY / CC0 with author attribution & live HTTP 200 verification). Allowlisted `https://wger.de` explicitly in Helmet CSP `imgSrc` (zero wildcards).
- Added multi-provider external image generator script (`server/scripts/generate-exercise-images.mjs`) supporting `OPENAI_API_KEY`, `GEMINI_API_KEY`, and `FAL_KEY` (verified with `--dry-run`) for future AI studio visual generation.
- Expanded live YouTube oEmbed-verified educational tutorials from **3** to **30** across bodyweight (7), gym (14), and yoga/pranayama (9). Added exact-exercise YouTube search fallback links and prominent **Watch Exercise Video on YouTube** / **Watch Yoga Demonstration on YouTube** buttons clearly distinguishing verified videos from search fallbacks.
- Extended `@repmetrics/shared` (`exerciseMediaSchema` optional `thumbnailUrl` and `sourceType`, plus `getExerciseVideoButtonLabel`, `getExerciseVideoSearchUrl`, and `getRecommendedPrescription`) and the Mongoose exercise model/serializer.
- Improved Exercise Library cards (category label, description snippet, uniform thumbnail placeholders), Exercise/Yoga Detail pages (recommended sets/reps/hold/rest, safety reminder, YouTube button, library-aware back link), Guided Workout Mode (session Pause/Resume, direct YouTube button, suggested sets/reps), Guided Yoga Mode (direct YouTube button and full pose guide link), and Admin Content CMS (published/image/missing/verified-video summary cards and per-row search-fallback labeling).
- Documented the `gemini-nano-banana-3` HTTP 503 capacity blocker for AI image generation.

## 2026-12-23 · Phase 21

- Completed final route-to-OpenAPI audit (**63 / 63** exact method+path matches), secret scan (**0** hits across 41 changed/new files), and compiled catalog/media/routine/plan count verification.
- Updated `ARCHITECTURE.md`, `README.md`, `KNOWN_ISSUES.md`, `PROGRESS.md`, and `TEST_REPORT.md` to reflect Phases 15–21 and remaining environment prerequisites.

## 2026-12-23 · Phase 20

- Added **18** editable starter training plans across Home (5), Gym (7), and Yoga (6) with `trainingPlans` collection, `/api/v1/plans/*`, Explorer (`/app/plans`), and Plan Detail/Editor (`/app/plans/:planId`).
- Added `GET /api/v1/analytics/yoga` and the **Yoga & Mobility Practice** analytics panel on `/app/analytics`, tracked separately from strength volume.
- Added RBAC-protected `/api/v1/admin/content/*` endpoints and `/app/admin/content` CMS UI (strict `role === "admin"` check). Fixed async middleware error propagation in `requireAdmin`.
- Synced `docs/openapi.yaml`, `API_CONTRACT.md`, and `DATABASE_SCHEMA.md`.

## 2026-12-23 · Phase 19

- Added optional unilateral `side` (`left` | `right` | `both`) on workout sets and `workoutType` (`strength` | `yoga` | `mobility`) on workouts (fully backward-compatible).
- Added **Guided Training Mode** (`/app/workouts/active/guided`) with current-exercise visuals, collapsible video & cues, rest timer presets, unilateral set logging, and workout completion.
- Added **Guided Yoga Mode** (`/app/yoga/routines/:routineKey/practice`) with live pose hold timer, Left/Right transitions, breathing guidance, next-pose preview, and real `yoga` session logging excluded from strength volume.

## 2026-12-23 · Phase 18

- Integrated **44** verified open-license Wikimedia Commons demonstration images (with stored source URL, creator attribution, and license) and **3** YouTube oEmbed-verified educational video tutorials (`push-up`, `barbell-bench-press`, `bodyweight-squat`) into `server/src/exercises/catalog-media.ts`.
- Allowlisted `https://thumb.wikimedia.org` alongside `https://upload.wikimedia.org` in Helmet CSP (zero wildcards) and included `media`/`videos` in `--enrich-reference`.
- Added lazy-loaded `ExerciseThumbnail` previews with error fallback across Exercise Library, Yoga Library, and Saved Exercises cards.
- Added `server/test/media.test.ts` validating open-license origins, attributions, and catalog key mappings.

## 2026-12-23 · Phase 17

- Added **37** Yoga poses and Pranayama breathing guides (Standing, Sitting, Backbend, Balancing, Relaxation/Recovery, Inversions, and 7 Pranayama practices) bringing the catalog to **163 unique entries**, all tracked as `timed` with Sanskrit names, alignment cues, counterposes, and explicit safety notices on advanced inversions and `Kapalabhati`.
- Added **10** ready-to-follow Yoga Routines with `yogaRoutines` collection, seed integration, and `/api/v1/yoga/*` endpoints.
- Added the dedicated **Yoga & Mindfulness Hub** (`/app/yoga`) and **Routine Detail** (`/app/yoga/routines/:routineKey`) pages, and synced `docs/openapi.yaml`, `API_CONTRACT.md`, and `DATABASE_SCHEMA.md`.

## 2026-12-23 · Phase 16

- Expanded the exercise catalog from 59 to **126 unique, richly documented exercises** (**53** Bodyweight / No-Equipment, **73** Gym Equipment), enriching all 59 original entries with descriptions, breathing cues, benefits, common mistakes, safety notes, modifications, and progressions.
- Added `smith_machine`, `medicine_ball`, `suspension_trainer`, and `exercise_ball` to `equipmentOptions` and UI labels.
- Added transactional, non-destructive `--enrich-reference` mode to the catalog seed CLI while keeping `--reference-catalog` strictly insert-only.
- Added dynamic library headings and a `Movement pattern` filter to the Exercise Library.
- Synced `docs/openapi.yaml` with `/favorites`, `/favorites/ids`, `/favorites/{exerciseId}`, the new `/exercises` query params, and updated equipment enum values.

## 2026-12-23 · Phase 15

- Added **Explore & Learn** (`/app/explore`) and **Saved Exercises** (`/app/explore/saved`) with library tabs (`No equipment`, `Gym equipment`, `Yoga & flexibility`), sorting, training-type filters, and quick **Add to workout** actions.
- Extended the exercise schema with optional, backward-compatible learning, media attribution, video, and yoga fields, plus Sanskrit name search on `GET /exercises`.
- Added the owner-scoped `userFavorites` collection and `/api/v1/favorites` endpoints (with account-deletion cleanup).
- Built reusable `ExerciseMediaGallery` (lazy loading, stage switcher, attribution, graceful fallback) and click-to-load `ExerciseVideoPlayer` (`youtube-nocookie.com` facade), and updated Helmet CSP with explicit non-wildcard allowlists.
- Added internal `role` (`user` | `admin`, default `user`) to `users` for upcoming RBAC content management.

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
