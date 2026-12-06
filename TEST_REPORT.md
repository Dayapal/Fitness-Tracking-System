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
