# Implementation roadmap

Complete and verify one phase at a time. Ask for approval at each gate. The [project context](PROJECT_CONTEXT.md) defines the scope and the [test report](TEST_REPORT.md) defines the evidence required. Phases and gates below are planned unless [progress](PROGRESS.md) indicates otherwise.

| Phase | Work and deliverables | Acceptance evidence |
| --- | --- | --- |
| 0 · Discovery and technical planning | Inspect repository and tooling. Write the twelve project memory files with architecture, schema, API, design, analytics, security, risks, and tests. | Initial state and tools recorded, assumptions stated, documents reviewed, no feature implementation, approval requested. |
| 1 · Project foundation | Set up npm workspaces, React/Vite, Express, shared TypeScript, Tailwind, environment schemas and examples, lint/format, logger and errors, health routes, MongoDB connectivity, and test runners. Create initial health OpenAPI entries. | UI and API start, proxy resolves health, ready endpoint proves DB connectivity given a configured instance, lint/types/tests pass, production build succeeds, installed versions recorded. |
| 2 · Authentication and security | Implement user and session models, registration, bcrypt, login, JWT verification, refresh rotation, logout, auth UI and route guards, owner access patterns, and rate limits. | Test success, malformed and invalid credentials, expiration, refresh races/replay, logout revocation, protected routes, and isolation. |
| 3 · Design system and shell | Theme tokens, responsive app layout, reusable shadcn/ui controls, profile navigation, landing, onboarding, routing and error states. | Keyboard navigation, responsive shell, working theme, functional links, and empty-state paths verified in browser. |
| 4 · Exercise library | Model and API, verified catalog of 50+ categorized exercises for opt-in development seeds, searchable filters, details, and custom CRUD. Document curated reference-data availability for release. | Verify catalog accuracy and reuse rights, exercise visibility, search/pagination, archived history, and client integration. |
| 5 · Workout tracking engine | Active draft lifecycle, set measurements and completion, rest timer, recovery, history, historical performance, editing, duplication, and deletion. | Test complete tracking flow, retries, conflict handling, recovery after reload, inactive drafts excluded from history, and tenant boundaries. |
| 6 · Analytics engine | Implement aggregations, volume and strength rules, record replay, streaks, activity, muscle allocation, comparison periods, and rolling averages. | Manually calculated fixtures pass, UTC and DST boundaries verified, updates/deletes reflected in all affected results. |
| 7 · Dashboard and visualizations | Real KPIs, chart and calendar views, date controls, recent activity, accessible chart tables and summaries. Dashboard goal module becomes available with Phase 8. | UI output traced to API responses, range and unit behavior verified, responsive charts pass empty/loading/error checks. |
| 8 · Templates, goals, and achievements | CRUD, reorder, start from template, goal windows/status and dashboard module, personal record and consistency achievements. Plan starter routines for Push Day, Pull Day, Leg Day, Upper Body, Lower Body, Full Body, and Push Pull Legs. | Verify template availability, accurate progress, changed evidence, and duplicate-free achievements under retries and concurrent reads. |
| 9 · Settings and advanced features | Profile and preferences, password change and recovery, account deletion, exports, and workout search. | Verify persistence, preferences through analytics and display, controlled email delivery if configured, export safety, and resumable cleanup. |
| 10 · Security hardening | Defensive review of access controls, validation, dependency exposure, logs, headers, cookies, CORS, CSRF, refresh, rate limits, and configuration. | Regression tests for expected rejection behavior, dependency findings recorded and addressed by severity, audit notes and residual risk documented. |
| 11 · Performance | Measure bundle, requests, rendering, aggregation and index plans on realistic fixtures. Apply lazy loading, pagination or measured caching where warranted. | Baselines and comparable post-change results with dataset, target environment, and commands; DB plans and bundle changes recorded. |
| 12 · Comprehensive testing | Complete test matrix and user journey, with authorization, data correctness, malformed inputs, accessibility, and responsive checks. | Record results and remaining platform gaps. Reproduce registration through logout in Playwright against real API and test MongoDB. |
| 13 · DevOps and deployment preparation | Docker, Compose, CI, health checks, environment configuration, Atlas setup guidance, operations monitoring, backups and rollback. | Verify Docker builds and Compose health, run CI commands, rehearse restore and rollback, and document any unverified hosted integration. |
| 14 · Production audit and portfolio | Review code and interactions, remove stale or mock code, run all checks, verify docs, browser compatibility, and actual screenshots if available. | Record full test and build status, data and security review, accessibility evidence, verified screenshots and known limitations. |

## Phase 1 entry plan

Approval is the entry condition. Bootstrap root npm metadata and lockfile, `client`, `server`, and `shared` modules, strict TypeScript settings, test configuration, dev proxy, `.env.example`, `.gitignore`, and the health endpoint. Evaluate compatible Node 22 patches and unpinned library candidates using registry metadata at install time. Test the local `mongod` in an isolated workspace-specific data directory and loopback port with a single-node replica set. Use the driver for initialization if needed because `mongosh` is unavailable. Docker and hosted MongoDB are independent of local bootstrap when the local instance is suitable.

Run locked install, lint, type checks, health tests, build, browser smoke where available, and a readiness request against the configured database. Record actual commands and dependency versions before requesting approval for Phase 2.

## Phase 5 implementation notes

The workout domain uses `server/src/workouts`, the editor and history use `client/src/workouts`, and the shared request and response contracts use `@repmetrics/shared/workouts`. Extend the exercise and account models for immutable snapshots and evidence revisions. Reuse the account-scoped query cache, navigation, catalog API, and shared controls.

Use Zustand for per-editor state and add server-side Temporal for IANA calendar bounds. Verify the single-draft index, transactional requests, stale revisions, archived exercise snapshots, mobile input, and recovery after a failed save. Code and tests run against a loopback replica set. Analytics and goals remain under their respective phase gates.

## Phase 6 implementation notes

Add the analytics module under `server/src/analytics` and the request and response schemas under `@repmetrics/shared/analytics`. Read the existing indexes using the installed MongoDB driver. Use the existing Temporal dependency for date bounds. Replay weighted set evidence in chronological order, and use a snapshot read for overview so aggregates and evidence use the same committed data.

Verify all six routes, hand-calculated examples, inclusive and exclusive calendar boundaries, timezone changes, cross-account cursors, and updates through the workout API. Update OpenAPI and the project memory before the Phase 7 dashboard gate.

## Phase 7 implementation notes

Build analytics presentation under `client/src/analytics` with shared range filters, query keys, and chart and table panels. Connect the dashboard and detail routes to the six Phase 6 endpoints. Load Chart.js when a panel has data. Invalidate the owner-scoped analytics cache after completed workout writes.

Verify real completed workouts through the dashboard, chart and table values, date range and units, calendar navigation, record filters, request recovery, and reflow at 320 CSS px. Review the existing workspace flows before opening the Phase 8 gate.

## Phase 8 implementation notes

Use `server/src/planning`, `client/src/planning`, and `@repmetrics/shared/planning` for templates, goals, and achievements. Reuse the workout draft transaction and the analytics evidence cursor. Store the latest achievement projection under the owner's evidence revision. Verify concurrency, date boundaries, archived exercise references, template starts, goal recalculation, and browser workflows.

## Phase 9 implementation notes

Extend the auth service, shared account schemas, and workspace settings. Use a MongoDB owner write lock for new private writes, a persisted deleting state, and indexed cleanup batches. Stream owner-scoped exports and expand workout search to include exercise snapshots. Use the existing runtime and dependencies. Test on the loopback replica set with a test recovery sender. Live recovery delivery requires a configured verified sender.

## Phase 10 implementation notes

Review Express middleware, routes, environment validation, auth/session code, private data queries, and the compiled client. Keep the existing stack. Verify browser and API behavior, bounded requests, safe diagnostics, JWT and cookie policy, and owner isolation against the loopback replica set. Run dependency advisory checks on both the full workspace and runtime packages. Record ingress and operational gaps in the audit notes.

## Phase 11 implementation notes

Measure the compiled Phase 10 push and the Phase 11 build against the same synthetic history with a 2,000-workout owner. Inspect cold route resources, repeated API requests, and execution plans. Preserve cursor order, owner scope, and record evidence. Prefer projections, bounded pages, and existing client caching ahead of adding storage or runtime dependencies.

## Phase 12 implementation notes

Extend the existing test suites with focused contract and component checks, a real unseeded database case, and a registration-through-logout browser journey. Use axe with keyboard and responsive assertions at representative screens. Run the browser regression against the dev proxy and compiled same-origin app with isolated fixture databases. Fix verified defects and document unaudited environments.

## Phase 13 implementation notes

Use the pinned Node version and MongoDB release for the multi-stage image, local Compose services, and hosted CI fixture. Keep the development database on a private Compose network with a persistent volume. Use the existing live and ready endpoints for rollout checks. Validate the workflow and rehearse the documented backup, restore, and compatible-image rollback in an isolated environment. Configure hosted environments only after approval.

## Phase 14 implementation notes

Review dependency use, source reachability, screens, ownership, and analytics with the pinned stack. Compare the Express routes with OpenAPI and run the complete database-backed suite. Verify the curated catalog import in an isolated release-mode database. Use the compiled app and clearly labeled synthetic workouts for portfolio screenshots. Record hosted and assistive-technology verification limits.
