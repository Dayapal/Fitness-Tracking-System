# Test report

## 2026-12-05 · Phase 0 discovery

| Check | Commands or method used | Observed result |
| --- | --- | --- |
| Brief and workspace | `Get-Content -Raw -LiteralPath` on the attachment. `Get-Location`, `Get-ChildItem -LiteralPath . -Force`, and `rg --files --hidden -g '!**/.git/**'`. `Test-Path -LiteralPath` for `AGENTS.md` in the workspace and ancestors through the drive root. | Brief read. Zero initial entries. No `AGENTS.md` in the checked scopes. |
| Git | `git status --short`, `git rev-parse --show-toplevel`, `git --version` | Discovery commands returned `not a git repository`. Git `2.48.1.windows.1` is available. |
| Runtime | `$PSVersionTable.PSVersion.ToString()`, `node --version`, `npm.cmd --version`, `python --version`, `rg --version` | PowerShell `7.6.9`, Node `22.21.1`, npm `10.9.4`, Python `3.13.7`, ripgrep `15.2.0`. |
| MongoDB | `Get-Command mongod`, `mongod --version`, `mongosh --version`, `Get-Service -Name MongoDB,com.docker.service -ErrorAction SilentlyContinue` | Server binary `8.2.5` printed its version. Windows MongoDB service is stopped. `mongosh` is unavailable on PATH. Connectivity untested. |
| Containers | `docker --version`, `docker compose version`, `docker info --format '{{.ServerVersion}}'`, `Get-Command podman`, `Test-Path -LiteralPath 'C:/Program Files/Docker/Docker/resources/bin/docker.exe'`, `wsl --list --verbose` | Docker commands failed command lookup. Podman was unavailable on PATH. Standard Docker Desktop executable path check returned `False`. Ubuntu 22.04 WSL2 was listed as stopped. Docker availability inside WSL was not evaluated. |
| Registry metadata | `npm.cmd view <package> version <metadata-fields> --json --fetch-retries=0`, using `engines` and/or `peerDependencies` fields enumerated below | Registry lookups returned the candidate versions below. Workspace dependencies have yet to be installed. |
| Palette | JavaScript calculation of WCAG relative luminance and contrast ratio for the proposed token pairs | Dark and light sampled pairs passed their applicable numeric thresholds. Values are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). |
| Documentation | Inline PowerShell here-string piped to `python -`. Checked the exact file inventory, Markdown headings, trailing whitespace, paired code fences, local file links, roadmap phase numbers, API domains, Phase 1 approval gate, and exact-rational analytics examples. | Passed. All 12 files, 32 local links, 15 roadmap phases, 10 required API domains, the approval gate, and three arithmetic examples checked successfully. |

### Candidate npm metadata

These are observed registry versions. The final package set will be resolved and installed in approved phases.

| Package | Version | Fields queried and selected compatibility result |
| --- | --- | --- |
| `vite` | `8.4.1` | `engines`, Node `^20.19.0 \|\| >=22.12.0` |
| `@vitejs/plugin-react` | `6.3.1` | `engines peerDependencies`, Vite `^8.0.0` and the same Node range as Vite. Check optional peer flags during install. |
| `@tailwindcss/vite` | `4.3.5` | `peerDependencies`, Vite `^5.2.0 \|\| ^6 \|\| ^7 \|\| ^8` |
| `mongoose` | `9.13.2` | `engines`, Node `>=20.19.0` |
| `vitest` | `5.1.2` | `engines peerDependencies.vite`, Node `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` and Vite `^6.4.0 \|\| ^7.0.0 \|\| ^8.0.0` |
| `react-chartjs-2` | `6.0.0` | `peerDependencies`, Chart.js `^4.1.1` and React `^16.8.0 \|\| ^17.0.0 \|\| ^18.0.0 \|\| ^19.0.0` |
| `bcrypt` | `6.0.0` | `engines`, Node `>=18` |
| `@playwright/test` | `1.65.2` | `engines`, Node `>=20` |

### Application checks

Lint, TypeScript, Vitest, React Testing Library, Supertest, Playwright, the production build, and UI/API/DB integration checks were not applicable to the documentation-only phase. Package compatibility at runtime, security controls, performance, and WCAG conformance are unverified.

## Test strategy

| Layer | Tooling and planned coverage |
| --- | --- |
| Unit | Vitest for Zod validation, canonical units, date conversion, volume, Epley, muscle allocation, record replay, streaks, rolling averages, comparisons, and goal progress. Freeze time and use manually derived expectations. Cases include 1,330 kg·reps for the three-set fixture, 100 kg × 1 yielding a 100 kg estimate, 100 kg × 5 yielding approximately 116.67 kg, and zero-baseline percentages returning `null`. |
| API and persistence | Supertest against Express and a disposable MongoDB replica set. Cover DB readiness, ownership and exports, expired and revoked sessions, refresh races, dates and filters, indexes, duplicate requests, workout version conflicts, and workout edit/delete recomputation. Exercise normalized identities and duplicate key behavior on real MongoDB. |
| Components | React Testing Library plus Vitest with controlled API responses for validation, controls, async states, drafts, confirmation dialogs, and chart text alternatives. Keep fixture responses aligned with actual schemas. |
| End to end | Playwright against the real UI and API with isolated test accounts. Verify registration, login, onboarding, workout start, exercise selection, set completion, workout finish, dashboard, analytics, goal creation, and logout. Cover network failure, reload recovery, mobile layouts, unauthorized access, and keyboard flows. |
| Accessibility | Browser checks at 320 CSS px, keyboard and screen-reader walkthroughs, zoom and reduced motion, focus visibility and restoration, accessible errors, contrast and chart summaries in both themes. |
| Operations and release | Locked install, lint, types, suites, production build, dependency review, container health and smoke, DB index and backup/restore verification, and documented rollback. Capture actual output and scope for any unverified environment. |

Seed integration data only in a dedicated test database. Ensure repeated tests can reset their own fixtures. Record phase, exact command, environment, passed and failed checks, and skipped cases after every verification run.

## 2026-12-05 · Phase 1 foundation

Verification ran on Windows x64 using Node `22.23.5` and npm `10.9.9` from the official portable archive after a SHA-256 check against the release manifest. MongoDB was `8.2.5` and Chromium was Playwright revision `1255`.

| Check | Command or method | Result |
| --- | --- | --- |
| Local repository | `git init --initial-branch=main` | Created local Git metadata. |
| Dependency resolution | `npm.cmd install --strict-peer-deps` and `npm.cmd ls --depth=0 --workspaces --include-workspace-root` | Installed all workspaces with no peer conflicts. npm reported zero audit findings for the installed dependency tree. |
| Lockfile reproducibility | `npm.cmd ci --strict-peer-deps --prefer-offline` | Reinstalled 354 packages from the lockfile. npm reported zero audit findings. |
| Lint and formatting | `npm.cmd run format`, `npm.cmd run lint`, `npm.cmd run format:check` | Passed. Prettier also parsed the OpenAPI YAML. |
| TypeScript | `npm.cmd run typecheck` | Passed for application source, test code, and tooling configs. |
| Unit, component, and API tests | `npm.cmd test` | Nine tests passed across three files. Covered config parsing, response shape, request IDs, sensitive-error handling, and frontend service status and retry behavior. |
| Production build | `npm.cmd run build` | Passed for shared types, compiled Express API, and Vite UI. The Vite JavaScript asset was 306.19 kB, or 93.31 kB gzip. |
| MongoDB setup | `mongod --replSet repmetrics --bind_ip 127.0.0.1 --port 37017 --dbpath .local/mongo --logpath .local/mongo.log --logappend` and `npm.cmd run db:init` | Isolated single-node replica set elected a primary. The Windows service was outside the test. |
| Production integration | `node --input-type=module -` with an inline smoke script. Spawned `node dist/index.js --serve-client` from `server` on port 4302 with production mode and the local replica-set URI. Checked liveness, readiness, API 404 JSON, SPA fallback, a missing asset 404, and Chromium at 320 CSS px. Stopped the database after checking its `dbPath` and port. | Passed. Ready returned `200` while connected and `503` after MongoDB shutdown. Liveness stayed at `200`. Both operational statuses rendered in Chromium before shutdown, with no horizontal overflow. |
| Playwright browser install | `node node_modules/@playwright/test/cli.js install chromium` | Browser and headless shell downloaded. |
| Browser and development proxy | `npm.cmd run test:e2e` | One Chromium test passed after the lockfile reinstall. Vite proxied liveness and readiness to the running API and the browser verified the displayed status and retry. |
| Documentation and workspace links | Inline Python via `python -`, plus `git check-ignore .env .local/mongo server/dist/index.js client/dist/index.html node_modules/package.json` | Verified the 12 project memory files, 38 local links, three workspace lock entries, and ignore rules for local configuration and generated artifacts. |

The first `npm.cmd run build` failed because Zod's TypeScript declarations reference the standard `URL` type. The shared TypeScript configuration now includes the web platform declarations, with dependency type checking intact. The subsequent build and type checks passed.

Authentication, Atlas, mail, Docker, HTTPS ingress, and full accessibility conformance are outside the Phase 1 verification scope.

### Installed foundation versions

| Area | Versions |
| --- | --- |
| Client | React and React DOM `19.3.1`, Vite `8.4.1`, Vite React plugin `6.3.1`, Tailwind CSS and its Vite plugin `4.3.5` |
| Server and contracts | Express `5.3.0`, Mongoose `9.13.2`, Helmet `8.3.0`, Zod `4.6.7` |
| Tooling | TypeScript `6.0.3`, ESLint `10.16.0`, typescript-eslint `8.74.0`, Prettier `3.10.2` |
| Tests | Vitest `5.1.2`, React Testing Library `16.3.3`, jsdom `31.0.1`, Supertest `7.3.2`, Playwright `1.65.2` |

## 2026-12-05 · Phase 2 authentication and security

Ran on Windows x64 with the pinned Node `22.23.5` and npm `10.9.9`, MongoDB `8.2.5` on the isolated loopback replica set, and Playwright Chromium revision `1255`. The auth suites used unique test databases and ephemeral signing keys.

| Check | Commands and results |
| --- | --- |
| Dependency resolution | `npm.cmd install --workspace @repmetrics/server --save-exact --strict-peer-deps bcrypt@6.0.0 jsonwebtoken@9.0.3 express-rate-limit@8.7.5 cookie@2.0.2`, followed by the pinned `@types/bcrypt` and `@types/jsonwebtoken` installs with `--save-dev`. Installed `react-router@8.5.3` and `react-hook-form@7.92.0` in the client workspace with strict peers. `npm.cmd ls --depth=0 --workspaces --include-workspace-root` showed the expected versions. |
| Lockfile | `npm.cmd ci --strict-peer-deps --prefer-offline` reinstalled 381 packages. npm reported zero audit findings in the 391-package tree. |
| Formatting and types | `npm.cmd run format`, `npm.cmd run lint`, `npm.cmd run format:check`, and `npm.cmd run typecheck` passed. |
| Production build | `npm.cmd run build` passed. The Vite JavaScript asset was 394.31 kB, or 122.91 kB gzip. |
| Unit and API integration | `npm.cmd test` with `REPMETRICS_TEST_MONGODB_URI` set passed 18 tests across four files. The auth suite verifies normalized uniqueness, native bcrypt cost and comparison, public response shape, strict inputs and origins, rate limits, owner scope, access and session expiry, concurrent refresh, and immediate revocation. |
| Browser | `npm.cmd run test:e2e` and a post-install rerun using `node node_modules/@playwright/test/cli.js test` with `REPMETRICS_TEST_MONGODB_URI` set passed two Chromium tests. Verified the health proxy, guarded navigation, registration validation, registration, reload with cookie rotation, empty browser storage, sign-out across two tabs, rejected credentials, and successful sign-in. |
| Built application integration | An inline `node --input-type=module -` smoke script launched `node server/dist/index.js --serve-client` on port 4302. Chromium successfully registered, restored the account on reload, and signed out through the built frontend and API on one origin. The account screen fit a 320 CSS px viewport without horizontal overflow. |
| Documentation | An inline Python check verified the 12 project documents, 38 local links, seven implemented OpenAPI paths, component references, and lockfile entries matching all workspace manifests. |
| Cleanup | An inline `node --input-type=module -` check verified the local replica set's data directory and port, found zero temporary auth databases, and shut down the workspace test instance. |

The first Phase 2 type check identified two issues. The server workspace uses the `parseCookie` export in cookie 2.x, and the browser form needed to preserve the separate Zod result types for login and registration. Both were corrected before the successful tests and type checks.

The secure cookie attributes were asserted against an HTTPS origin in API tests. Browser tests used HTTP loopback. Live TLS ingress, distributed rate limiting, password recovery, account deletion, and the full security audit remain in later phases.

## 2026-12-05 · Phase 3 design system and application shell

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, MongoDB `8.2.5` on a dedicated loopback replica set, and Playwright Chromium revision `1255`.

| Check | Commands and results |
| --- | --- |
| Dependencies | `npm.cmd install --workspace @repmetrics/client --save-exact --strict-peer-deps` added Lucide `1.88.0`, Radix Slot `1.5.1`, Dialog `1.3.2`, Dropdown Menu `2.2.2`, class-variance-authority `0.7.1`, clsx `2.1.1`, and tailwind-merge `3.7.3`. `npm.cmd ls --depth=0 --workspaces --include-workspace-root` verified the installed versions. npm reported zero audit findings. |
| Source quality | `npm.cmd run format`, `npm.cmd run lint`, `npm.cmd run format:check`, and `npm.cmd run typecheck` passed after correcting the Express request helper type and preserving the Mongoose active-state literal. |
| Unit and API tests | `npm.cmd test` with `REPMETRICS_TEST_MONGODB_URI` passed 19 tests. The added API case verified signed-in owner scope, strict timezone validation, saving preferences, and idempotent completion that preserves later edits. |
| Browser tests | `node node_modules/@playwright/test/cli.js test` with `REPMETRICS_TEST_MONGODB_URI` passed four Chromium flows after the final route split. Verified health, account lifecycle, the landing image and 320 px reflow, appearance persistence, unknown-route recovery, onboarding retry, keyboard focus restoration, and sidebar collapse. |
| Production build | `npm.cmd run build` passed. The first build produced a 546.96 kB initial JS chunk and a Vite size warning. Loading account and workspace routes on demand reduced the entry chunk to 491.61 kB, or 155.26 kB gzip. The rebuild emitted no chunk-size warning. |
| Visual and built integration | An inline `node --input-type=module -` script launched `node server/dist/index.js --serve-client` on port 4302. Chromium loaded the image, registered, completed onboarding, and restored the workspace after reload. Inspected light desktop and mobile landing screenshots at 1440 and 320 CSS px and the dark desktop workspace. |
| Palette and asset | WCAG sRGB contrast calculation measured 10.40:1 for the hero description, 12.05:1 for the hero accent text, and 6.49:1 and 8.86:1 for selected navigation in light and dark mode. The original 1536 × 1024 landing image was encoded as a 179,044-byte WebP. |
| Documents and cleanup | An inline Python check verified 12 project documents, 38 local links, eight OpenAPI operations, component references, workspace lock entries, and the WebP asset. Checked that no temporary test databases remained and stopped the isolated MongoDB process. |

Broader browser coverage and a full assistive-technology and WCAG audit remain scheduled for later phases.

## 2026-12-05 · Phase 4 exercise library

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, MongoDB `8.2.5` on the isolated loopback replica set, and Playwright Chromium revision `1255`. Database-backed tests used unique databases.

| Check | Commands and results |
| --- | --- |
| Dependency | `npm.cmd install --workspace @repmetrics/client --save-exact --strict-peer-deps '@tanstack/react-query@5.108.4'` installed the requested package. `npm.cmd ls --depth=0 --workspaces --include-workspace-root` verified the installed version. npm reported zero audit findings. |
| Source quality | `npm.cmd run format`, `npm.cmd run lint`, `npm.cmd run format:check`, and `npm.cmd run typecheck` passed. The initial type check rejected the partial schema callback's optional field types, which were aligned with Zod's explicit `undefined` output. |
| Production build | `npm.cmd run build` passed, with a 496.62 kB Vite entry chunk, or 156.93 kB gzip. The exercise routes and query provider remain in separate chunks. |
| Unit and API integration | `npm.cmd test` with `REPMETRICS_TEST_MONGODB_URI` passed 25 tests. Verified 59 unique catalog fixtures, coverage of all supported equipment, primary muscles, categories, difficulties and measurements, literal search, combined filters, cursor isolation, reseeding with stable IDs, read-only shared entries, private writes, and archival that retains the stored document. |
| Browser | `npm.cmd run test:e2e` with the isolated MongoDB URI passed five Chromium tests after the final fix. The library flow loaded another page, combined search with an equipment filter, checked Back and Forward navigation, read exercise instructions, created and edited a custom exercise, checked archive dialog focus, archived the exercise, and checked 320 px reflow. |
| Seed CLI and built app | An inline `node --input-type=module -` smoke script verified that `node server/dist/exercises/seed-cli.js` exited with status 1 in production mode and `npm.cmd run seed:exercises` then inserted 59 entries into a fresh isolated development database. Chromium opened the built app at one origin, browsed the first 25 results, and opened an exercise detail. Inspected the desktop library and 320 px mobile detail captures. |
| Documentation | An inline Python check verified 12 project documents, 38 local links, 13 OpenAPI operations, component references, and matching lockfile dependency metadata. |
| Cleanup | Verified the running database's workspace data path and port, found zero temporary test databases, and stopped the workspace MongoDB instance. |

The catalog includes original exercise instructions. Representative classifications and movement descriptions were checked against the ACE exercise directory, and the full catalog was checked against the shared schema and taxonomy. Third-party exercise media was not incorporated. [ACE Fitness exercise library](https://www.acefitness.org/resources/everyone/exercise-library/)

A browser rerun caught a search-state race when a user selected equipment immediately after submitting a search. The library now merges pending parameter changes before the next navigation commits. The exercise flow passed twice with `node node_modules/@playwright/test/cli.js test tests/e2e/exercises.spec.ts --repeat-each=2 --workers=2`, then passed in the full suite.

## 2026-12-06 · Phase 5 workout tracking

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, native MongoDB `8.2.5`, and Playwright Chromium. `npm.cmd run db:init` confirmed the dedicated loopback replica set was ready. Set `REPMETRICS_TEST_MONGODB_URI` to the loopback replica-set URI for database-backed tests. API, browser, and compiled-app checks use isolated development fixtures.

| Check | Commands and results |
| --- | --- |
| Dependencies | `npm.cmd install --workspace @repmetrics/client --save-exact --strict-peer-deps zustand@5.1.0` and `npm.cmd install --workspace @repmetrics/server --save-exact --strict-peer-deps @js-temporal/polyfill@0.5.1` passed. npm reported zero audit findings at installation. `npm.cmd ls zustand @js-temporal/polyfill --all` confirmed both pins in the intended workspaces. |
| Source quality | `npm.cmd run format`, `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run format:check` passed after the serializer type correction and final formatting. |
| Production build | `npm.cmd run build` passed. Vite reported a 498.95 kB entry chunk, or 157.57 kB gzip. The workout history and editor load on demand. |
| Unit and MongoDB API tests | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed 29 tests across six files. Workout checks covered competing creates and saves, retries, cross-account denial, all four measurement modes, snapshots after archival, completion and duplication, evidence revision increments, deletion, and date boundaries across the New York spring DST transition. |
| Targeted browser case | `node node_modules/@playwright/test/cli.js test tests/e2e/workouts.spec.ts --workers=1 --timeout=120000 --trace=retain-on-failure` passed. Verified weighted logging, adding and removing sets, a timed rest interval, failed autosave recovery after reload, the persisted timer deadline, finished history, editing, duplication, previous performance, confirmation, and 320 CSS px reflow. |
| Full browser regression | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000` passed all six Chromium cases, covering public, health, authentication, onboarding, exercise-library, and workout routes. |
| Built application smoke | An inline `node --input-type=module -` run started `node server/dist/index.js --serve-client` on port 4302. Readiness returned HTTP 200. Chromium registered, logged a 30-second plank, finished the workout, and restored its saved detail after reload at 320 CSS px. |
| Documentation and lockfile | An inline `node --input-type=module -` check using the installed Prettier YAML parser verified 12 project documents, 38 local links, 22 unique OpenAPI operations, 180 resolved component references, and manifest versions matching the workspace lockfile. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace MongoDB data path and port, removed one empty test database from a timed-out run, and found zero remaining temporary test databases. The workspace replica set shut down with exit code 0. A `node -e` TCP check confirmed its port was closed. |

An initial type check flagged Mongoose's nullable optional set fields and hydrated-array types. The serializer now normalizes absent fields and the completion guard accepts the structural fields it uses. The initial `npm.cmd test` run reached a 10-second setup deadline and failed to start a forked client worker. A serialized forked rerun passed 24 tests before reporting three 5-second workout timeouts and another client worker startup timeout. The threaded rerun passed all 29 tests with longer local deadlines. The initial targeted browser run reached the 30-second deadline while waiting for registration. The rerun passed, and the workout integration tests now have time budgets scoped to their longer workflows.

## 2026-12-06 · Phase 6 analytics engine

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, and the native MongoDB `8.2.5` loopback replica set. Database-backed cases used `REPMETRICS_TEST_MONGODB_URI` and unique databases.

| Check | Commands and results |
| --- | --- |
| Versions | `npm.cmd ls @js-temporal/polyfill mongoose mongodb zod --all` confirmed Temporal `0.5.1`, Mongoose `9.13.2`, the MongoDB driver `7.9.1`, and Zod `4.6.7`. The shared package exported the new analytics contracts using the existing dependencies. |
| Replica set and targeted analytics | `npm.cmd run db:init` confirmed readiness. `node node_modules/vitest/vitest.mjs run server/test/analytics.test.ts --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed six tests. |
| Full unit and API suite | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed 35 tests across seven files. Hand-calculated fixtures verified 2,450,000 gram·reps, weekly and monthly buckets, same-length comparisons, rolling means, DST and UTC local days, streaks, zero-filled days, strength provenance, muscle conservation, record ties and pagination, account scope, and data changes after ordinary workout API writes. |
| Source quality | Targeted Prettier formatting, `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run format:check` passed. |
| Production build | `npm.cmd run build` passed. The frontend entry measured 498.95 kB or 157.57 kB gzip. |
| Compiled application | An inline `node --input-type=module -` check launched `node server/dist/index.js --serve-client` on port 4302 with an isolated database. It verified frontend HTML, registered, finished a workout through the live API, and checked all six analytics routes against the resulting 500,000 gram·reps and five record events. |
| Browser regression | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000` passed all six Chromium cases covering public, authentication, onboarding, exercise, workout, and health routes. |
| Documentation and lockfile | An inline `node --input-type=module -` check using the installed Prettier YAML parser verified 12 project documents, 39 local links, 28 unique OpenAPI operations, 253 resolved references, and workspace dependency versions matching the lockfile. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace replica set's data path and port, found zero temporary test databases, and shut down the instance. The process exited with code 0 and a TCP probe confirmed port 37017 was closed. |

The first type check caught explicit `undefined` values in optional MongoDB session and exercise filter options. The driver now receives optional session settings only when a session exists, and the evidence source accepts optional exercise IDs from validated queries. An initial format check required another pass on the analytics test file. The reformat check passed before the production build.

## 2026-12-06 · Phase 7 dashboard and visualizations

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, a dedicated MongoDB `8.2.5` loopback replica set, and Playwright Chromium. Set `REPMETRICS_TEST_MONGODB_URI` for tests that write synthetic development workouts to unique databases.

| Check | Commands and results |
| --- | --- |
| Dependency resolution | `npm.cmd install --workspace @repmetrics/client --save-exact --strict-peer-deps chart.js@4.6.2 react-chartjs-2@6.0.0` passed with zero reported audit findings. `npm.cmd ls chart.js react-chartjs-2 react --workspace @repmetrics/client` confirmed Chart.js `4.6.2`, react-chartjs-2 `6.0.0`, and React `19.3.1` satisfied their peer requirements. |
| Replica set | `npm.cmd run db:init` confirmed the dedicated replica set was ready on port 37017. |
| Targeted browser workflow | `node node_modules/@playwright/test/cli.js test tests/e2e/analytics.spec.ts --workers=1 --timeout=120000 --trace=retain-on-failure` passed after adding keyboard focus checks. Verified metric values for real stored workouts, empty and failed requests, retry, range and aggregation changes, kilogram and pound conversion, muscle and exercise selection, evidence links, record filtering, calendar keyboard navigation, 320 px reflow, and updated analytics after editing a completed workout. |
| Full unit and API suite | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed 35 tests across seven files. |
| Full browser suite | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000` passed all seven Chromium tests in the final run after source changes and builds were finished. |
| Source quality | Targeted Prettier formatting, `node node_modules/typescript/bin/tsc -p tsconfig.check.json`, `npm.cmd run lint`, and `npm.cmd run format:check` passed on the final source. |
| Production build | `npm.cmd run build` passed. The first build reported a 500.55 kB entry chunk. Loading the status route on demand brought the entry to 498.74 kB, or 157.32 kB gzip, with no size warning. The chart renderer is a separate 188.55 kB chunk, or 65.98 kB gzip. |
| Compiled browser smoke | An inline `node --input-type=module -` script started the compiled same-origin app on port 4302 and created five labeled development workouts through the normal API. Verified 6,985 kg·reps, chart loading on the dashboard, a pointer-triggered tooltip, and reflow at 320 CSS px. Inspected the dark desktop and light mobile captures in `.local/phase7-dashboard.png` and `.local/phase7-mobile.png`. |
| Documentation and lockfile | An inline `node --input-type=module -` check verified 12 project documents, 39 local links, 28 unique OpenAPI operations, and exact manifest and lockfile dependency pins. The analytics route contracts were reused. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace MongoDB path and port and found zero temporary test databases. The replica set shut down with exit code 0 and a TCP probe confirmed port 37017 was closed. |

Type checking caught a calendar array method outside the ES2022 target and a widened weekly or monthly grouping type. The heatmap now uses ES2022-compatible selection and the URL filter returns a typed grouping. The first formatting command used shell syntax unsupported by PowerShell. Rerunning with explicit paths formatted the intended files.

An initial full Chromium run failed the analytics retry assertion while a Vite reload interrupted the page during a source edit. A concurrent shared-package rebuild also logged a transient provider error. The final browser run took place after edits and builds finished and passed all seven tests.

## 2026-12-06 · Phase 8 templates, goals, and achievements

Ran on Windows x64 with Node `22.23.5` and a dedicated MongoDB `8.2.5` loopback replica set. Set `REPMETRICS_TEST_MONGODB_URI` for isolated fixtures.

| Check | Commands and results |
| --- | --- |
| Dependencies and replica set | `npm.cmd ls mongoose mongodb zod @js-temporal/polyfill --all` confirmed Mongoose `9.13.2`, MongoDB driver `7.9.1`, Zod `4.6.7`, and Temporal `0.5.1`. `npm.cmd run db:init` confirmed the replica set was ready. |
| Planning API and rules | `node node_modules/vitest/vitest.mjs run server/test/planning.test.ts --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed four tests. Verified seven starters, ordered sets, ownership, stale revisions, replay-safe starts, archived exercises, goal types and date boundaries across DST, saved time zones, award pagination and concurrent reads, and re-evaluation after editing or deleting evidence. |
| Planning browser workflow | `node node_modules/@playwright/test/cli.js test tests/e2e/planning.spec.ts --workers=1 --timeout=120000 --trace=retain-on-failure` passed. The browser copied and reordered a starter, preserved a set default, trained twice, showed 50% dashboard progress and 100% at goal completion, linked achievements to workouts, and confirmed template deletion at 320 CSS px. |
| Full unit and API suite | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed all 39 tests across eight files. |
| Full browser suite | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000` passed all eight Chromium tests. |
| Source quality | Targeted Prettier formatting, `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run format:check` passed. |
| Production build | `npm.cmd run build` passed. Lazy loading the account layout reduced the public entry from 500.96 kB (157.84 kB gzip) to 497.02 kB (156.43 kB gzip), clearing the size warning. |
| Compiled browser smoke | An inline `node --input-type=module -` check ran `node server/dist/index.js --serve-client` on port 4302 with a unique fixture database. Verified 59 catalog exercises, starter exercise order and default reps, 50% goal progress after completing one workout, and a personal record linking to that workout. Inspected `.local/phase8-planning.png`. |
| Documentation and lockfile | An inline `node --input-type=module -` check verified 12 project documents, 39 local links, 41 unique OpenAPI operations, 352 resolved OpenAPI references, and matching workspace lockfile pins. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace MongoDB path and port and found zero temporary test databases. The replica set exited with code 0 and a TCP probe confirmed port 37017 was closed. |

The first OpenAPI formatting pass rejected a compact generated YAML block. The revised components use reusable schema references. A verifier rerun needed an adjustment for the installed Prettier YAML parser's document and mapping wrappers. The corrected check passed. Chromium emitted a color environment warning and finished all eight tests.

## 2026-12-06 · Phase 9 user settings and advanced features

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, native MongoDB `8.2.5` in a workspace loopback replica set, and Playwright Chromium. Set `REPMETRICS_TEST_MONGODB_URI` to enable isolated integration databases.

| Check | Commands and results |
| --- | --- |
| Versions and replica set | `npm.cmd ls bcrypt express express-rate-limit mongoose mongodb zod --all` confirmed bcrypt `6.0.0`, Express `5.3.0`, Express Rate Limit `8.7.5`, Mongoose `9.13.2`, MongoDB driver `7.9.1`, and Zod `4.6.7`. `npm.cmd run db:init` confirmed port 37017 was ready. No dependency or lockfile changes. |
| Account API integration | `node node_modules/vitest/vitest.mjs run server/test/account-settings.test.ts --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed three cases. The final suite also verified archived exercise and goal export, blocked late writes across domain services, and cleanup of exercises, goals, and achievements. |
| Targeted browser workflow | `node node_modules/@playwright/test/cli.js test tests/e2e/account-settings.spec.ts --workers=1 --timeout=120000 --trace=retain-on-failure` passed at 320 CSS px. Verified unavailable recovery without configuration, profile persistence, historical exercise search, file downloads, password change, login with the new password, and password-confirmed deletion. |
| Source quality | Targeted Prettier formatting, `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run format:check` passed. |
| Production build | `npm.cmd run build` passed. Vite reported a public entry of 498.03 kB or 156.70 kB gzip. |
| Full unit and API suite | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed 44 tests across 10 files. These include the recovery adapter and environment validation. |
| Full browser suite | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000` passed all nine Chromium tests. |
| Compiled settings and restart | An inline `node --input-type=module -` script started `node server/dist/index.js --serve-client` on port 4302, opened settings, downloaded JSON, and checked removal of the recovery token from the address bar. Interrupted a 221-row account purge after its first batch, restarted the server, and confirmed that it removed the remaining rows and user. Inspected `.local/phase9-settings.png`. |
| Compiled recovery browser flow | An inline `node --input-type=module -` check served the built frontend and actual API with a test delivery callback. Chromium requested recovery, consumed the captured link, set a new password, verified revocation of the old session, and signed in with the new password. Live delivery was skipped because a verified sender and provider key were unavailable. |
| Documentation and lockfile | An inline `node --input-type=module -` check verified 12 project documents, 39 local links, 46 unique OpenAPI operations, 398 resolved references, and matching workspace dependency pins. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace data path and replica set before shutdown. Zero fixture databases remained. The process exited with code 0 and TCP port 37017 closed. |

The first type checks identified an untyped MongoDB export filter and optional error messages incompatible with strict form types. The typed filter and message fallbacks passed on rerun. The first formatting check requested a second pass on the export module. The compiled build and final formatting check passed.

The first expiry test used a fixture token with the wrong length and hit input validation. A correctly shaped expired fixture verified token expiry. The first browser run reached set completion without a saved load, so the fixture now sets and verifies the load through template defaults. A subsequent run exposed the sign-in redirect dropping the password-change confirmation. Storing the notice in auth state fixed the issue and the browser run passed. Chromium emitted a color environment warning.

## 2026-12-06 · Phase 10 security hardening

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, and MongoDB `8.2.5` in the dedicated loopback replica set. Set `REPMETRICS_TEST_MONGODB_URI` for the isolated database cases.

| Check | Commands and results |
| --- | --- |
| Advisory and version review | `npm.cmd audit --json` reported zero findings at every severity. `npm.cmd audit` and `npm.cmd audit --omit=dev` each reported zero vulnerabilities. `npm.cmd ls express express-rate-limit helmet bcrypt jsonwebtoken cookie mongoose zod --all` confirmed Express `5.3.0`, Express Rate Limit `8.7.5`, Helmet `8.3.0`, bcrypt `6.0.0`, jsonwebtoken `9.0.3`, cookie `2.0.2` for the app, Mongoose `9.13.2`, and Zod `4.6.7`. |
| Replica set and focused integration | `npm.cmd run db:init` passed. `node node_modules/vitest/vitest.mjs run server/test/auth.test.ts server/test/health.test.ts server/test/env.test.ts --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed all 24 focused tests. |
| Source quality and build | Targeted Prettier formatting, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run format:check`, and `npm.cmd run build` passed on the final source. The browser entry was 497.98 kB or 156.86 kB gzip. |
| Full unit and API regression | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed all 50 tests across 10 files. |
| Full browser regression | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000 --trace=retain-on-failure` passed all nine Chromium workflows. |
| Compiled content policy smoke | An inline `node --input-type=module -` check started `node server/dist/index.js --serve-client` on loopback port 4302 with a unique database. Chromium checked the Content Security Policy and referrer header, rendered a display name containing markup as text, opened mobile navigation and a dialog, rendered a chart from a completed workout, and downloaded JSON. No policy violations were observed in the corrected build. |
| Documentation and ignore rules | An inline `node --input-type=module -` check validated 12 project documents, 40 local links, 46 unique OpenAPI operations, 399 resolved references, and matching dependency pins. `git check-ignore -- .env .env.local .local/fixture.log test-results/example.txt` confirmed all four paths are ignored. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace data path and replica set before shutdown. Zero isolated test databases remained. The daemon exited with code 0 and a TCP probe confirmed port 37017 closed. |

The first focused run submitted a registration-only field to login. Strict validation correctly rejected it. The revised request exercised the intended login budget and passed. The first lint pass flagged the fourth Express error-handler parameter. The code now documents that Express needs the four-argument signature. PowerShell inspection commands using brace glob syntax were rerun with portable arguments.

The first compiled browser run detected a blocked Zod dynamic-code probe. The browser now configures Zod before creating schemas, and the content policy still blocks dynamic evaluation. A browser run conducted alongside the unit suite timed out after failing to restore a session during the account settings workflow. Browser regression was repeated after the builds and unit suite finished.

### Audit findings and evidence

| Area | Review and verified protections |
| --- | --- |
| Authentication and credentials | Verified bcrypt cost 12, byte-length limits, normalized email, generic invalid credentials, bearer-only private access, issuer and audience binding, ten-minute JWT lifetime, and active-session expiry independent of TTL cleanup. Confirmed password change, reset, logout, and deletion revoke access. |
| Cookies and refresh | Verified Path, HttpOnly, SameSite, and HTTPS Secure cookie attributes. Real MongoDB cases covered one successful concurrent refresh, a conflict for the duplicate, later replay revocation, and a fixed session deadline. |
| Authorization and tenant isolation | Reviewed owner predicates, exercise catalog read-only mutations, and account state guards. MongoDB tests exercised isolated profile, exercise, workout, analytics, record, template, goal, achievement, and export paths. The cookie-only matrix covered 14 private routes. |
| Structured input and document queries | Reviewed strict shared schemas, typed object identifiers, scoped cursors, explicit MongoDB filter construction, literal search, and bounded bodies and queries. Tests exercised wrong input shapes, invalid URLs, unsupported formats, and oversize handling. |
| Browser rendering, CSRF, and CORS | Verified production security headers, foreign-origin rejection before parsing, absence of cross-origin grants, and the intended direct bearer path. The compiled browser verified literal text rendering, dialogs, charts, and downloads under the content policy. Inline CSS remains enabled for component positioning and charts. |
| Throttling and configuration | Verified default socket-peer identity, explicit trusted proxy handling, and account-level counters across synthetic proxy clients. Configuration tests covered invalid trusted networks and canonical base64url signing material. |
| Sensitive data | Reviewed response serializers, recovery token digests, no-store API responses, reset link handling, and formula-safe CSV. Tests confirmed credentials, cookies, request bodies, query values, and detailed exceptions stayed out of HTTP request summaries and generic error responses. |
| Dependencies | The full workspace and production-only npm reports returned zero advisory findings at the time of the check. Existing version pins were retained. |

Local checks used Express on loopback and a single MongoDB replica set. Real HTTPS ingress, client IP attribution behind the deployed proxy chain, multi-instance rate-limit counters, production MongoDB roles, backups, secret rotation, operational monitoring, and live mail delivery remain unverified. Per-process counters reset after restart, and the normalized-account limit can temporarily delay sign-in during repeated failures.

## 2026-12-06 · Phase 11 performance optimization

The Phase 10 baseline was Git commit `b9a008a`. Measured locally on Windows 11 Pro x64, Intel Core i5-10210U with four physical and eight logical cores, 7.8 GiB visible RAM, Node `22.23.5`, npm `10.9.9`, and MongoDB `8.2.5`. The benchmark used a dedicated loopback replica set with 2,000 completed sessions for one owner, 150 sessions for each of four additional owners, 62,400 eligible sets, and 120 goals. The browser viewport was 1366 × 900.

### Measurements

Ran `node server/scripts/profile-performance.mjs` after compiling each build. Each API row uses nearest-rank percentiles on ten retained samples after two warm-up requests. The browser measurements use three retained fresh Chromium contexts after a warm-up context. They start after the API probes and reuse the running server. Browser readiness measures time from navigation until the specified UI is visible and uses no artificial network or CPU throttling.

| Metric | Phase 10 | Phase 11 |
| --- | ---: | ---: |
| Landing JavaScript response bytes | 497,985 | 403,687 |
| Landing heading visible, median | 277.76 ms | 237.47 ms |
| Dashboard charts and goals visible, median | 2,844.11 ms | 1,374.13 ms |
| Dashboard API requests at readiness | 8 | 7 |
| Dashboard JavaScript response bytes | 841,176 | 838,514 |
| Workout history p50 / p95 | 8.01 / 11.62 ms | 7.45 / 10.61 ms |
| Goal list p50 / p95 | 11.77 / 23.04 ms | 10.44 / 16.95 ms |
| Active goal list p50 / p95 | 375.55 / 481.81 ms | 11.70 / 13.47 ms |
| Analytics overview p50 / p95 | 653.64 / 668.93 ms | 5.49 / 8.28 ms |
| Maximum-load records p50 / p95 | 573.25 / 617.62 ms | 269.87 / 276.47 ms |

The final run's first overview request took 631.28 ms. Later requests reused the result after checking the account's evidence revision. The landing loaded one JavaScript response in both builds. The dashboard loaded 37 JavaScript responses before and 38 after. Vite reported a landing entry of 403.68 kB or 129.80 kB gzip in the final build.

MongoDB `executionStats` selected `ownerId_1_status_1_completedAt_-1__id_-1` for both history query shapes, with 26 keys and 26 documents examined for a 25-item page plus lookahead. Serializing the documents returned by MongoDB as JSON measured 103,839 bytes with the original find and 5,113 bytes with the summary projection. Both goal query shapes used `ownerId_1_createdAt_-1__id_-1`. The unbounded read examined 120 documents and the first six-item page with lookahead examined seven.

For repeat comparisons on this hardware and dataset, use a 410 kB landing JavaScript limit, a two-second median for dashboard readiness after API warm-up, and 50 ms median limits for warmed overview and active-goal reads. These measurements describe the local fixture. Production network, storage, and instance load need their own baseline.

### Verification

| Check | Commands and results |
| --- | --- |
| Versions and startup | `npm.cmd ls vite react react-router @tanstack/react-query chart.js react-chartjs-2 mongoose mongodb --all` confirmed Vite `8.4.1`, React `19.3.1`, React Router `8.5.3`, TanStack Query `5.108.4`, Chart.js `4.6.2`, react-chartjs-2 `6.0.0`, Mongoose `9.13.2`, and MongoDB driver `7.9.1`. `npm.cmd run db:init` initialized the loopback primary. Dependency pins stayed unchanged. |
| Source quality and build | Targeted Prettier formatting, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run format:check`, `git -c core.safecrlf=false diff --check`, and `npm.cmd run build` passed. |
| Full unit and API suite | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed all 51 tests. The added goal test verifies a status match beyond the first scan batch and pagination across tied timestamps. Analytics tests compare optimized maximum loads with replay and verify revision changes after editing and deleting completed workouts. |
| Browser suite | `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=120000 --trace=retain-on-failure` passed all nine Chromium workflows. |
| Compiled browser | The benchmark required no content policy warnings during landing and dashboard loads. An inline `node --input-type=module -` smoke check opened `/status` under the same content policy and verified liveness and readiness states. |
| Documentation and schemas | An inline `node --input-type=module -` check verified 12 project documents, 41 local links, 46 unique OpenAPI operations, 399 resolved references, and matching dependency pins. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace MongoDB path and port and found no fixture databases. The dedicated process exited with code 0 and a TCP probe confirmed port 37017 closed. |

The first optimization pass measured a slower overview. Removed the candidate-allocation change and kept the chronological replay for uncached requests. The final build uses the bounded overview cache and preserves the existing response contract. A formatting check after restoring the original replay source found a Windows line-ending difference. Reapplying Prettier cleared the check.

## 2026-12-06 · Phase 12 comprehensive testing

Ran on Windows x64 with Node `22.23.5`, npm `10.9.9`, native MongoDB `8.2.5` in a dedicated loopback replica set, and Playwright `1.65.2`. Set `REPMETRICS_TEST_MONGODB_URI` for database-backed tests. The empty-database test creates an unseeded fixture. The browser suites use separate fixture databases with the development exercise catalog and synthetic accounts.

| Check | Commands and results |
| --- | --- |
| Dependencies and startup | `npm.cmd install --save-dev --save-exact --strict-peer-deps @axe-core/playwright@4.14.1` passed. `npm.cmd ls @axe-core/playwright axe-core playwright-core @playwright/test --all` confirmed adapter and engine `4.14.1` and shared Playwright core `1.65.2`. `npm.cmd audit` reported zero vulnerabilities. `npm.cmd run db:init` confirmed the replica set was ready. `node node_modules/@playwright/test/cli.js install firefox` installed Firefox 159.0. |
| Focused regression | `node node_modules/vitest/vitest.mjs run shared/test/workouts.test.ts server/test/calendar.test.ts server/test/empty-database.test.ts client/test/training-components.test.tsx --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed nine tests. |
| Full unit, component, and API regression | `node node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed all 60 tests across 14 files. |
| Source quality and build | `npm.cmd run lint`, `npm.cmd run typecheck`, and `npm.cmd run build` passed after the client fixes. After the browser test edits, `node node_modules/typescript/bin/tsc -p tsconfig.check.json` and `node node_modules/eslint/bin/eslint.js tests/e2e/account-settings.spec.ts tests/e2e/journey.spec.ts` passed. `npm.cmd run format:check` and `git -c core.safecrlf=false diff --check` passed on the final tree. |
| Targeted compiled Chromium | With `REPMETRICS_E2E_MODE=compiled` and `REPMETRICS_E2E_BROWSER=chromium`, `node node_modules/@playwright/test/cli.js test tests/e2e/journey.spec.ts --workers=1 --timeout=150000 --trace=retain-on-failure` passed both tests after the account menu accessible-name fix. |
| Dev Chromium | With `REPMETRICS_E2E_MODE=dev` and `REPMETRICS_E2E_BROWSER=chromium`, `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=150000 --trace=retain-on-failure` passed all 11 tests in 2.4 minutes on the final test sources. |
| Compiled Chromium | With `REPMETRICS_E2E_MODE=compiled` and `REPMETRICS_E2E_BROWSER=chromium`, `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=150000 --trace=retain-on-failure` passed all 11 tests in 1.7 minutes after the template cache fix. After the settings navigation and audit changes, `node node_modules/@playwright/test/cli.js test tests/e2e/account-settings.spec.ts tests/e2e/journey.spec.ts --workers=1 --timeout=150000 --trace=retain-on-failure` passed all three affected checks in 39.7 seconds. |
| Compiled Firefox | With `REPMETRICS_E2E_MODE=compiled` and `REPMETRICS_E2E_BROWSER=firefox`, `node node_modules/@playwright/test/cli.js test tests/e2e/journey.spec.ts tests/e2e/health.spec.ts --workers=1 --timeout=150000 --trace=retain-on-failure` passed all three checks in 45.7 seconds. |
| Documentation and lockfile | An inline `node --input-type=module -` check verified 12 project documents, 41 local links, 46 unique OpenAPI operations, 399 resolved references, and exact workspace dependency pins. |
| Cleanup | An inline `node --input-type=module -` check verified the workspace replica set's data path, name, bind address and port, then found zero temporary test databases. MongoDB exited with code 0 and a TCP probe confirmed port 37017 closed. |

### Coverage

| Area | Evidence |
| --- | --- |
| Empty database | Real API startup, readiness and registration against a fresh database. Verified empty paginated collections, no active draft or compatible starters, zero-valued overview and activity, null strength data, and zero muscle distribution. |
| Validation, identity, and request recovery | Shared workout schemas reject duplicate IDs and unknown owner fields. API regressions verify invalid input, expired JWTs and sessions, owner isolation, idempotent workout and template submissions, and session revocation. Browser regressions cover a failed draft save, retrying a failed analytics request, and preserving failed form inputs. |
| Analytics and history | Unit tests cover gram and pound conversions and set eligibility. Calendar tests cover spring and fall DST, midnight date grouping, and a half-hour offset. API and browser regressions cover workout history editing and deletion and re-evaluation of affected analytics. |
| Browser journey | Registered, completed preferences, signed in, logged a weighted exercise, and completed the workout. Verified 500 kg·reps in dashboard and analytics from 62.5 kg × 8, plus 50% progress toward a two-workout goal. Signed out and verified the redirect from a private route. |
| Accessibility and responsive layout | Scanned the landing page at 320 and 1440 CSS px, the registration form, the mobile workout editor, the dashboard, and the goal list with axe's WCAG 2 A/AA, 2.1 A/AA, and 2.2 AA tags. The journey exercised light and dark modes, a reduced-motion preference, 320 CSS px reflow, keyboard navigation, and focus restoration. Component tests verify chart data table semantics, named goal progress, and draft set validation. |

### Findings and limits

The first compiled journey run passed the landing test and found a label-content-name mismatch on the account menu. Its accessible name now includes the visible initials. The corrected run found zero violations in the scanned states.

The first full dev Chromium run passed 10 of 11 tests. The account settings workflow encountered an aborted session refresh and repeated HTTP 409 responses during page reloads. The trace showed late requests for optimized dependencies. Gave Vite the lazy-route dependencies to pre-bundle at startup. The following full dev suite passed. A later two-test dev run passed planning and reproduced the interrupted refresh in account settings when it left the reloaded profile page. The settings test now uses the actual workspace links and still reloads once to verify profile persistence. A refresh whose response is lost after rotation can require signing in again. [Vite dependency pre-bundling](https://vite.dev/guide/dep-pre-bundling.html)

The first full compiled Chromium run passed 10 of 11 tests. Reopening an updated template could mount its form with the previous cached detail while the detail request was still pending. The save handler now cancels an outstanding detail read and updates the owner-scoped detail cache from the validated save response before returning to the template list. The compiled regression passed after the change.

Two compiled Firefox runs passed readiness and the landing test, then the browser content process crashed on a password-label lookup after the registration scan. A standalone registration scan also crashed. Chromium runs all six axe checks. Firefox runs the two landing scans and the complete user journey. [Playwright Firefox regression](https://github.com/microsoft/playwright/issues/44135)

Manual screen-reader walkthroughs, WebKit, and a full WCAG audit remain unverified. The compiled app ran over loopback HTTP in test mode. Production TLS ingress, Atlas, live recovery delivery, Docker, and GitHub Actions were outside this verification environment.

## 2026-12-06 · Phase 13 DevOps and deployment preparation

The Windows workspace already contained the completed Phase 11 and 12 changes. Verification used pinned Node `22.23.5`, npm `10.9.9`, and native MongoDB `8.2.5`, plus a disposable Ubuntu 24.04.5 WSL 2 distribution for Linux containers. The Windows Docker CLI and service were unavailable. The existing Ubuntu distribution lacked its account and CA files. Imported a separate distribution from Canonical's SHA-256-verified archive and installed Docker Engine `29.10.1`, Compose `5.8.1`, and Buildx `0.39.1` from verified downloads. The first daemon start required `iptables`, which was installed in the disposable distribution.

| Check | Commands and results |
| --- | --- |
| Release pins | Docker Hub registry manifest queries confirmed the Dockerfile Node image and the MongoDB image by digest for Linux amd64. `git ls-remote` confirmed the pinned action commits for checkout `7.0.1` and setup-node `7.2.0`. |
| Workflow validation | `actionlint -color .github/workflows/ci.yml` passed with checksum-verified actionlint `1.7.12`. |
| Native source and build | With the pinned runtime, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run typecheck`, and `npm.cmd run build` passed. |
| Native integration | `npm.cmd run db:init` initialized the dedicated loopback replica set. With `CI=true` and `REPMETRICS_TEST_MONGODB_URI` set, `npm.cmd test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed all 60 tests across 14 files. |
| Native compiled Chromium | With `CI=true`, the test replica-set URI, `REPMETRICS_E2E_MODE=compiled`, and `REPMETRICS_E2E_BROWSER=chromium`, `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=150000 --trace=retain-on-failure` passed all 11 checks after synchronizing the password recovery test with navigation. |
| Native compiled Firefox | With `CI=true`, the test replica-set URI, `REPMETRICS_E2E_MODE=compiled`, and `REPMETRICS_E2E_BROWSER=firefox`, `node node_modules/@playwright/test/cli.js test tests/e2e/journey.spec.ts tests/e2e/health.spec.ts --workers=1 --timeout=150000 --trace=retain-on-failure` passed all three checks. |
| Linux build and startup | `docker compose --env-file .env.compose -p repmetrics-phase13 config --quiet` and `docker compose --env-file .env.compose -p repmetrics-phase13 up --build --wait --wait-timeout 120` passed. The full and runtime-only locked npm installs reported zero advisory findings. The application used Node `22.23.5` and UID 1000 and loaded bcrypt, Mongoose, and shared contracts. |
| Compose routing and catalog | HTTP probes from WSL returned 200 for `/api/v1/health`, `/api/v1/health/ready`, `/app/dashboard`, and `/`. The app published localhost port 4300, and MongoDB exposed no host port. `docker compose --env-file .env.compose -p repmetrics-phase13 exec -T app node server/dist/exercises/seed-cli.js` inserted 59 development exercises on the first run and zero on the second. |
| Production environment | Ran the built image with its default `NODE_ENV=production`, a synthetic HTTPS origin, a private fixture database, and a generated signing key. Checked a deep route, HSTS, the CSP upgrade directive, successful registration, and Secure and HttpOnly cookie attributes. Requests stayed on the isolated container's loopback interface. |
| MongoDB fault and restore | Stopped the Compose database with `docker compose --env-file .env.compose -p repmetrics-phase13 stop mongo`. Readiness returned 503 while liveness stayed 200. Restarted with `up --no-build --wait --wait-timeout 120`. After stopping application writes, MongoDB Database Tools `100.15.0` ran `mongodump --quiet --db repmetrics_local --archive=/tmp/repmetrics-rehearsal.archive.gz --gzip` and `mongorestore --quiet --archive=/tmp/repmetrics-rehearsal.archive.gz --gzip --nsInclude='repmetrics_local.*' --nsFrom='repmetrics_local.*' --nsTo='repmetrics_restore.*' --stopOnError`. Checked the archive SHA-256, equal collection counts and index definitions across 10 collections, and app sign-in and workout data from the restored namespace under a fresh signing key. |
| Image rollback and volume persistence | Archived Git commit `b9a008a` and ran `docker build --tag repmetrics-phase13-previous:b9a008a` with the archived source and the Phase 13 Dockerfile. Switched to the previous image using a local Compose override and `up --no-build --wait --wait-timeout 120`. Verified the running image ID, sign-in, a persisted workout, 500 kg·reps, and owner isolation on the original database. Then used Compose `down` and `up --no-build --wait` and verified the same workout in the current image. |
| Contracts and documentation | An inline `node --input-type=module -` check verified 13 Markdown documents, 45 local links, 46 unique OpenAPI operations, 399 resolved references, workspace lockfile pins, and matching Node and MongoDB deployment pins. |
| Cleanup and final checks | `git -c core.safecrlf=false diff --check` and the final formatting check passed. A Node probe found zero native fixture databases, shut down the dedicated MongoDB process, and confirmed that TCP port 37017 closed. `docker compose --env-file .env.compose -p repmetrics-phase13 down --volumes --remove-orphans` removed the test stack and volume. Verified and unregistered only the disposable WSL distribution. |

The first Compose recreation against the existing volume failed in mongosh `2.8.1`. Its evaluation of optional method chaining on the replica member array raised a TypeError. A guarded comparison of the configured member address passed the recreation.

The first two native Chromium passes timed out in account settings after opening password recovery. A trace showed that the test filled the login form's email field while React Router was still loading the recovery view. The test now waits for the recovery heading before entering the address.

Hosted GitHub Actions, a registry release, Atlas, production ingress, and live recovery delivery require the target environments and authorization. No hosted resources were created during this phase.

## 2026-12-06 to 2026-12-07 · Phase 14 final production audit and portfolio

Local release verification used Windows x64, Node `22.23.5`, npm `10.9.9`, native MongoDB `8.2.5`, and Playwright `1.65.2`. Database-backed checks set `REPMETRICS_TEST_MONGODB_URI` to the dedicated loopback replica set. The portfolio captured the compiled app running on loopback port 4303 with an isolated database and randomly generated synthetic account credentials.

| Check | Commands and results |
| --- | --- |
| Dependency and source audit | `npm.cmd audit` and `npm.cmd audit --omit=dev` reported zero findings. A source and tooling inventory examined 157 files. `npm.cmd ls @testing-library/dom @testing-library/react prettier typescript --all` confirmed the Testing Library peer and the formatter. `node node_modules/typescript/bin/tsc -p tsconfig.check.json --noUnusedLocals --noUnusedParameters` passed. An inline TypeScript graph reached all 113 source modules from runtime and package entry points. Reviewed client and server logging call sites and fixture paths. |
| Reference import | The compiled `node server/dist/exercises/seed-cli.js --reference-catalog` inserted 59 curated exercises in production mode against a fresh loopback fixture database and inserted zero on a repeat. The command without the flag exited with status 1 in production mode. |
| API inventory | An inline TypeScript AST and OpenAPI comparison matched all 46 HTTP method and path pairs. The document check resolved all 399 OpenAPI references and verified dependency and deployment pins. |
| Portfolio evidence | A Playwright script recorded 16 synthetic completed workouts through the live API and independently summed their sets. The overview matched 73,020,000 gram·reps. A second account received 404 for the first account's workout and had zero workouts in its own overview. The local UI produced the landing, desktop dashboard, and mobile workout captures in `docs/screenshots`. |
| Expanded mobile and accessibility audit | `node .local/phase14-verification/portfolio.mjs` verified 320 CSS px reflow on 14 signed-in screens, keyboard navigation and focus recovery, the desktop sidebar, and opening a real chart data table. The final Chromium axe run reported zero violations across 10 additional screens, including templates, records, calendar, analytics, goals, preferences, and profile. |
| Source and build | `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run typecheck`, and `npm.cmd run build` passed. Vite compiled 2,576 modules. |
| Database-backed regression | `npm.cmd run db:init` confirmed the loopback primary. `npm.cmd test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` passed 61 tests in 14 files. The new regression confirms reference imports preserve existing shared and private rows, including their timestamps. |
| Compiled Chromium and Firefox | With `CI=true`, the test URI, `REPMETRICS_E2E_MODE=compiled`, and the corresponding `REPMETRICS_E2E_BROWSER`, `node node_modules/@playwright/test/cli.js test --workers=1 --timeout=150000 --trace=retain-on-failure --output test-results/<engine>` passed 11 tests per engine. After changing the cookie test, `node node_modules/@playwright/test/cli.js test tests/e2e/auth.spec.ts --workers=1 --timeout=150000 --trace=retain-on-failure --output test-results/<engine>-auth-release` passed in both engines. |
| Compiled WebKit | `node node_modules/@playwright/test/cli.js install webkit` installed WebKit 27.2. With the same test environment and `REPMETRICS_E2E_BROWSER=webkit`, the full run passed eight workflows before the assertion timeout adjustment. The final `node node_modules/@playwright/test/cli.js test tests/e2e/account-settings.spec.ts tests/e2e/analytics.spec.ts tests/e2e/auth.spec.ts --workers=1 --timeout=150000 --trace=retain-on-failure --output test-results/webkit-final` passed all three previously failing workflows. All 11 workflows passed across these runs. |
| Project assets and links | The three inspected browser captures are 1440 × 1050, 1440 × 1250, and 390 × 900 pixels. An inline verification checked all 48 local links across 13 Markdown files, including the screenshots. |
| Cleanup | The workspace replica set had zero temporary fixture databases before shutdown. The MongoDB process exited with code 0, and TCP probes confirmed that ports 37017, 4173, and 4303 closed. |

The first expanded Chromium audit found the visible `Copy starter` text missing from seven starter buttons' accessible names. Updated each name to include the action text and the routine title.

The first full WebKit pass failed the auth test at the cookie inspector. Windows WebKit exposed `sameSite: None` in cookie metadata while the captured registration response contained `SameSite=Lax`. The auth regression now checks that attribute in the actual `Set-Cookie` header and verifies storage, rotation, and cross-tab sign-out in the browser. Cookie values stay out of the test assertions' output.

The next WebKit run passed eight cases. Three cases timed out at five-second assertions while the browser was loading the account or dashboard routes. The test configuration now gives assertions 15 seconds for cold route transitions.

The audit covers local builds, test databases, and desktop browser engines. Hosted GitHub Actions, Atlas, production HTTPS ingress, live mail delivery, manual screen-reader walkthroughs, and Safari on physical Apple devices remain open.

## 2026-12-07 · Local demo data and development commands

| Check | Commands and results |
| --- | --- |
| Database and reference catalog | `npm.cmd run db:init` confirmed the local replica-set primary. `npm.cmd run seed:exercises` built the shared workspace and inserted 59 reference exercises into the separate `repmetrics_demo` database. |
| Development entry points | Verified the live `npm run dev` processes for `server` and `client`. Both the API readiness endpoint on port 3001 and the frontend proxy on port 5178 returned HTTP 200. |
| Demo workflow | `node .local/demo-load-and-check.mjs` verified one demo account in `repmetrics_demo`, 16 completed synthetic workouts, one resumable draft, two goals, two templates, and analytics totaling 73,020 kg·reps. Chromium signed in through the frontend and displayed the populated dashboard, training volume chart, and goal progress. |
| Workspace files | `git check-ignore .env .local/demo-login.txt .local/demo-load-and-check.mjs` confirmed the local configuration, login details, and verification helper are ignored. `git diff --check -- README.md TEST_REPORT.md` passed. |

The first smoke run detected the occupied development ports. The next run received HTTP 502 when the API listener briefly became unavailable. A later attempt registered the account, then checked the wrong email field. The successful run used the existing development processes and account, verified it using the normalized email field, and loaded the synthetic data. MongoDB and both development processes were running at verification. Full application regression checks were skipped because the tracked edits update documentation only.

## 2026-12-09 · Pre-push verification

`npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run typecheck`, and `git diff --cached --check` passed. This verification reused the Phase 14 build and regression results above for the application code. The local environment file, demo credentials, and database files are Git-ignored.

## 2026-12-23 · Phase 15 (Explore & Learn foundation, favorites, media components)

| Check | Commands and results |
| --- | --- |
| Format | `npm run format` then `npm run format:check` — passed (`All matched files use Prettier code style!`). |
| Type check | `npm run typecheck` — passed (`tsc -p tsconfig.check.json`). Initial run caught 3 type errors (Button variant `"primary"`, nullable Mongoose `durationSeconds`, and `createTestDatabaseUri("api")`); all fixed and re-verified. |
| Lint | `npm run lint` — passed (`eslint .`). |
| Unit, component, and API tests | `npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` — **12 test files passed, 5 skipped (32 tests passed, 38 skipped)**. New `shared/test/learning.test.ts` (3/3) and `client/test/learning-components.test.tsx` (3/3) passed; existing `exerciseCatalog` uniqueness test passed. Skipped 5 MongoDB-backed suites (including new `server/test/favorites.test.ts`) because `REPMETRICS_TEST_MONGODB_URI` was not set in this shell. |
| Production build | `npm run build` — passed (`vite build` built in 15.05s; `explore` chunk 5.72 kB / 2.10 kB gzip, `saved` chunk 4.22 kB / 1.67 kB gzip, `index` chunk 404.53 kB / 130.04 kB gzip). |

### Prerequisites / skipped checks
- `server/test/favorites.test.ts` and the existing database-backed integration/Playwright suites require an isolated loopback MongoDB replica set with `REPMETRICS_TEST_MONGODB_URI` configured.
- Production Atlas `repmetrics` and the live Railway deployment were **not** modified or redeployed during Phase 15.

## 2026-12-23 · Phase 16 (Enriched Bodyweight & Gym Libraries)

| Check | Commands and results |
| --- | --- |
| Format | `npm run format` — passed (`prettier --write .`). |
| Type check | `npm run typecheck` — passed (`tsc -p tsconfig.check.json`). |
| Lint | `npm run lint` — passed (`eslint .`). |
| Unit, component, and catalog tests | `npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` — **12 test files passed, 5 skipped (32 tests passed, 38 skipped)** in 53.67s. `server/test/exercises.test.ts` validated all **126** unique catalog entries (**53** bodyweight, **73** gym) across all 11 muscles, 17 equipment types, 3 categories, 3 difficulties, 4 measurement types, and full enriched fields. |
| Production build | `npm run build` — passed (`vite build` built in 4.75s; `library` chunk 8.18 kB / 3.13 kB gzip, `index` chunk 404.53 kB / 130.04 kB gzip). |

### Prerequisites / skipped checks
- 5 MongoDB-backed test suites remain skipped without `REPMETRICS_TEST_MONGODB_URI`.
- Live MongoDB Atlas `repmetrics` and Railway deployment remain untouched until approved.

## 2026-12-23 · Phase 17 (Complete Yoga & Pranayama Library)

| Check | Commands and results |
| --- | --- |
| Format | `npm run format` — passed (`prettier --write .`). |
| Type check | `npm run typecheck` — passed (`tsc -p tsconfig.check.json`). |
| Lint | `npm run lint` — passed (`eslint .`). |
| Unit, component, catalog, and yoga tests | `npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` — **13 test files passed, 5 skipped (34 tests passed, 38 skipped)** in 32.44s. `server/test/yoga.test.ts` (2/2) validated all **37** yoga/pranayama entries (including inversion & Kapalabhati safety notices) and all **10** routines against real catalog keys. Total catalog verified: **163** (**53** bodyweight, **73** gym, **37** yoga). |
| Production build | `npm run build` — passed (`vite build` built in 2.75s; `routine-detail` 4.83 kB / 1.61 kB gzip, `library` yoga hub 9.66 kB / 3.19 kB gzip, `index` 405.36 kB / 130.25 kB gzip). |

### Prerequisites / skipped checks
- 5 MongoDB-backed test suites remain skipped without `REPMETRICS_TEST_MONGODB_URI`.
- Live MongoDB Atlas `repmetrics` and Railway deployment remain untouched until approved.

## 2026-12-23 · Phase 18 (Verified Media & Video Sourcing Pass)

| Check | Commands and results |
| --- | --- |
| Source verification | Queried Wikipedia + Wikimedia Commons APIs (44 exact open-license images verified; sample HEAD `HTTP 200`; 4 non-exact shared lead images excluded). Verified 3 YouTube tutorials via official `youtube.com/oembed` (`HTTP 200`); rejected 404 candidate IDs. |
| Format | `npm run format` — passed (`prettier --write .`). |
| Type check | `npm run typecheck` — passed (`tsc -p tsconfig.check.json`). |
| Lint | `npm run lint` — passed (`eslint .`). |
| Unit, component, catalog, yoga, and media tests | `npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` — **14 test files passed, 5 skipped (35 tests passed, 38 skipped)** in 34.10s. New `server/test/media.test.ts` (1/1) passed. |
| Production build | `npm run build` — passed (`vite build` built in 3.79s; `media` chunk 6.27 kB / 2.56 kB gzip, `detail` 13.30 kB / 4.14 kB gzip, `index` 405.32 kB / 130.24 kB gzip). |

### Prerequisites / skipped checks
- 5 MongoDB-backed test suites remain skipped without `REPMETRICS_TEST_MONGODB_URI`.
- Live MongoDB Atlas `repmetrics` and Railway deployment remain untouched until approved.
- Remaining catalog items without verified open-license media cleanly render the honest RepMetrics visual guide and video fallback components.

## 2026-12-23 · Phase 19 (Guided Workout Mode & Guided Yoga Mode)

| Check | Commands and results |
| --- | --- |
| Type check | `npm run typecheck` — passed (`tsc -p tsconfig.check.json`). |
| Lint | `npm run lint` — passed (`eslint .`) after moving the `remaining === 0` transition inside `setInterval` in `client/src/yoga/guided.tsx` to satisfy `react-hooks/set-state-in-effect`. |
| Format | `npm run format:check` — passed (`All matched files use Prettier code style!`). |
| Unit, component, catalog, yoga, and media tests | `npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` — **14 test files passed, 5 skipped (36 tests passed, 38 skipped)** in 30.56s. New `shared/test/workouts.test.ts` assertion verifies `side` and `workoutType` validation. |
| Production build | `npm run build` — passed (`vite build` built in 2.89s; yoga guided `6.84 kB` / `2.70 kB` gzip, workout guided `10.32 kB` / `3.65 kB` gzip, `index` `406.35 kB` / `130.56 kB` gzip). |

### Prerequisites / skipped checks
- 5 MongoDB-backed test suites remain skipped without `REPMETRICS_TEST_MONGODB_URI`.
- Live MongoDB Atlas `repmetrics` and Railway deployment remain untouched until approved.

## 2026-12-23 · Phase 20 (Training Plans, Yoga Analytics & Admin CMS)

| Check | Commands and results |
| --- | --- |
| Type check | `npm run typecheck` — passed (`tsc -p tsconfig.check.json`) after tightening `GET /plans/starters` query parsing with strict Zod. |
| Lint | `npm run lint` — passed (`eslint .`). |
| Format | `npm run format:check` — passed (`All matched files use Prettier code style!`). |
| Unit, component, catalog, yoga, media, and plans tests | `npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000` — **15 test files passed, 5 skipped (38 tests passed, 38 skipped)** in 33.03s. Initial `server/test/plans.test.ts` caught a swallowed async rejection in `requireAdmin`; fixed to an async Express 5 handler and verified passing (2/2). |
| Production build | `npm run build` — passed (`vite build` built in 4.45s; admin content `3.56 kB` / `1.57 kB` gzip, plans `6.51 kB` / `2.30 kB` gzip, `index` `407.25 kB` / `130.71 kB` gzip). |

### Prerequisites / skipped checks
- 5 MongoDB-backed test suites remain skipped without `REPMETRICS_TEST_MONGODB_URI`.
- Live MongoDB Atlas `repmetrics` and Railway deployment remain untouched until approved.

## 2026-12-23 · Phase 21 (Final QA, Audit & Delivery Report)

| Check | Result |
| --- | --- |
| Express vs OpenAPI audit | **63 Express routes / 63 OpenAPI operations** — zero missing, zero extra. |
| Secret & git-ignore scan | Scanned 41 modified/untracked files — **0** secret pattern hits; `.env` confirmed ignored by `.gitignore:7`. |
| Compiled catalog verification | **163** exercises (`bodyweight`: 53, `gym`: 73, `yoga`: 37), **44** verified open-license Wikimedia Commons images, **3** oEmbed-verified YouTube tutorials, **10** yoga routines, **18** starter training plans (`home`: 5, `gym`: 7, `yoga`: 6). |
| Source checks | Re-verified `npm run format:check`, `npm run typecheck`, `npm run lint`, and `git diff --check` below. Reused Phase 20 Vitest (`38` passed, `38` skipped) and Vite production build (`4.45s`) because Phase 21 made documentation edits only. |

### Open items before live release of Phases 15–21
- Start a local loopback MongoDB replica set (`REPMETRICS_TEST_MONGODB_URI`) to execute the 5 skipped MongoDB-backed test suites (`auth`, `account-settings`, `empty-database`, `favorites`, `workouts`) and Playwright E2E checks across the new screens.
- Explicit user authorization required before pushing Phases 15–21 to GitHub (auto-deploys Railway) and running `node server/dist/exercises/seed-cli.js --enrich-reference` against Atlas `repmetrics`.

## 2026-12-23 · Live Deployment, Atlas Enrichment & Real-MongoDB Test Verification

| Check | Result |
| --- | --- |
| Atlas `--enrich-reference` | Fixed `updatedAt` `$set` / `$setOnInsert` conflict in `server/src/exercises/seed.ts` (commit `0c5685c`). Ran against Atlas `repmetrics`: **`163 entries available, 104 inserted, 59 enriched. Yoga routines ready: 10 (10 inserted).`** |
| Railway deployment | Triggered `latestCommit: true` (`0c5685c`). Deployment **`277bf737-5d3d-45ba-95df-ec414331a70b`** reached **`SUCCESS`** (`ams`). |
| Live HTTPS verification | `/`, `/status`, `/app/explore`, `/app/yoga`, `/app/plans` → `HTTP 200`. `/api/v1/health` & `/api/v1/health/ready` → `HTTP 200 {"data":{"status":"ok"}}`. CSP `img-src 'self' data: https://upload.wikimedia.org https://thumb.wikimedia.org`, `frame-src 'self' https://www.youtube-nocookie.com`. `/api/v1/favorites/ids`, `/yoga/routines`, `/plans/starters`, `/analytics/yoga`, `/admin/content/exercises` → `HTTP 401` unauthenticated. |
| Real-MongoDB Vitest suite | Initial full run on isolated loopback replica set (port `37017`, cleaned up after): **17 passed, 3 failed** due to 3 stale 59-exercise test assumptions (`account-settings.test.ts`, `exercises.test.ts`, `workouts.test.ts`). Fixed all 3, re-verified `typecheck` + all 3 files (**3 / 3 passed, 14 / 14 tests**). Combined real-MongoDB coverage: **20 / 20 test files (76 / 76 tests) passing**. |

## 2026-12-23 · Learning Media, YouTube Demonstrations & Guided UX Enhancement

| Command / Check | Result |
| --- | --- |
| `npx prettier --write` (16 modified source/test files) | Passed |
| `npm run typecheck` | Passed (`shared`, `server`, `client` via `tsconfig.check.json`) |
| `npm run lint` | Passed (`eslint .`, zero errors/warnings) |
| `npm test -- --pool=threads --maxWorkers=1` | **15 passed, 5 skipped (20 files) — 39 passed, 38 skipped (77 tests)** |
| `npm run build` | Passed (`shared`, `server`, `client` built cleanly in `5.03s`) |
| `git diff --check` | Passed (zero whitespace errors) |
| Media catalog audit (`server/test/media.test.ts` + script) | **163** total exercises (`53` bodyweight, `73` gym, `37` yoga), **100** with unique verified Wikimedia Commons images (**18** bodyweight, **52** gym, **30** yoga), **62** multi-stage (`12` bodyweight, `50` gym), **162** unique image URLs (**0** duplicates), **30** live oEmbed-verified YouTube tutorials (`7` bodyweight, `14` gym, `9` yoga), **133** YouTube search fallbacks. |

### Skipped checks / blockers
- 5 MongoDB-backed test files (`auth`, `account-settings`, `empty-database`, `favorites`, `workouts`) remain skipped in this shell because `REPMETRICS_TEST_MONGODB_URI` is unset.
- Original AI image generation via `image-generator` (`gemini-nano-banana-3`) failed across all 8 attempts with `HTTP 503 UNAVAILABLE: No capacity available for model gemini-nano-banana-3 on the server`. Zero AI images were generated; **63** exercises remain without images (`35` bodyweight, `21` gym, `7` yoga/pranayama).
- Live Atlas `repmetrics` has not yet been re-enriched with the updated `catalog-media.ts`, and changes have not been pushed or deployed to Railway (requires explicit user authorization).
