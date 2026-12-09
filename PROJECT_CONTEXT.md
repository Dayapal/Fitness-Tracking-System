# RepMetrics project context

RepMetrics is a personal strength-training log and analytics application. The primary journey is registration, onboarding, logging and finishing a workout, reviewing training and personal records, setting goals, and returning to a saved draft or template. The intended GitHub profile is `dayapal`. The workspace had no Git repository or configured remote at discovery.

## Functional scope

| Area | Release scope |
| --- | --- |
| Account | Registration, login, logout, refresh, onboarding, profile, password change and recovery when email is configured, unit and timezone preferences, export, account deletion |
| Training | Searchable catalog and private custom exercises, active and recovered drafts, set completion, timed and resistance inputs, rest timer, notes, prior performance, workout history, edit, duplicate, delete |
| Planning | Ordered reusable templates, default sets and repetitions, optional starter routines, goals with observed progress and deadlines, achievement history |
| Analytics | Overview, strength, muscle groups, calendar and consistency, comparisons, personal records, recent training, volume and duration trends, transparent measurement rules |
| Delivery | Accessible dark and light responsive UI, versioned API, reproducible builds, test coverage, deployment preparation, operations and portfolio docs |

Payments, social feeds, wearables, coaching, and AI features are outside this release. Exercise content will be original text or material with documented reuse permission. Production catalog records are curated reference data. Demo workouts belong to development accounts and are explicitly labeled.

## Proposed decisions and assumptions

| Decision | Reason and verification |
| --- | --- |
| Single-user workspace per account | Every private resource has one owner. No organization or sharing model is required. |
| npm workspaces with `client`, `server`, and `shared` | One lockfile and shared Zod contracts support a modular monolith. Confirm selected dependency versions and successful installation in the phase that introduces them. |
| Node.js 22.23.5 and npm 10.9.9 | Phase 1 used the official Windows Node archive, checked its SHA-256, and pinned the runtime in `.node-version`. Keep future CI and Docker configurations aligned. |
| TypeScript 6.0 and jsdom for component tests | TypeScript 6.0.3 meets the installed ESLint TypeScript plugin peer range. jsdom provides the DOM required by React Testing Library under Vitest. |
| Development hosts and ports | The Vite server uses loopback port 5178 because port 5173 was occupied during setup. The API defaults to loopback port 3001. Use separate loopback ports for smoke tests. |
| Same-origin production topology | Static UI and `/api/v1` share a browser origin. A Vite proxy gives local development the same request shape. |
| Phase 2 session settings | Configure the browser origin explicitly. Authentication is disabled when its settings are omitted so the health-only foundation remains usable. Use a ten-minute access JWT, a thirty-day refresh session, and a five-second duplicate-refresh window. |
| Phase 2 request throttling | Use process-local per-IP limits for registration, login, and refresh. Revisit rate-limit storage and proxy identity before deploying multiple instances. |
| Phase 2 protected screen | `/app` shows account details and sign-out. Onboarding and the full application shell remain in Phase 3. Account defaults are metric units, UTC, and the system theme. |
| Phase 3 onboarding | Signed-in accounts without `onboardedAt` complete units and timezone setup before opening the dashboard. Appearance can also be selected during setup. The server keeps the original completion time on retries. |
| Phase 3 preferences and navigation | `PATCH /users/me` writes only the signed-in account's training preferences and onboarding state. Account theme is authoritative after sign-in. Guest appearance uses a browser-only theme value. The shell links to dashboard, preferences, and profile, and the existing health screen moves to `/status`. |
| Phase 4 catalog | Global entries are read-only and imported through an explicit development seed. Custom entries are visible and mutable only to their active owner. Archive removes an entry from selection while retaining its MongoDB identifier. |
| Phase 4 search | Use literal case-insensitive name search, sorted by normalized name and ID. Support primary or secondary muscle match, equipment, category, difficulty, measurement, and source filters. Keep cursor compatibility scoped to the caller and filters. |
| One active draft per account | Server is authoritative. Local draft recovery preserves pending changes and exposes version conflicts after reconnecting. |
| Phase 5 workout recording | Store canonical integer grams. Completed weighted sets require load and reps, assisted sets require assistance and reps, bodyweight sets require reps, and timed sets require seconds. Finish requires at least one completed set. Incomplete sets remain visible in history. |
| Phase 5 duplication | Copy exercise order and set targets from a completed session. Use current visible exercise snapshots and fresh entry IDs, set IDs, and start time. Clear notes, RPE, and set completion. A workout using an archived exercise can still be reviewed and edited. |
| Phase 5 retry and recovery policy | Keep draft edits and timer deadlines in owner-scoped browser storage. A changed server revision requires a user choice before applying pending edits. Create, finish, and duplicate use 24-hour transactional request receipts. |
| Phase 5 history dates | History filters use local dates in the requested or account IANA timezone. Use the server-only Temporal polyfill to convert calendar dates to indexed UTC bounds across DST. Historical datetime fields edit in device local time and send UTC instants. |
| Phase 6 analytics ranges | Use 30 local dates by default and derive a 30-day interval when one boundary is supplied. Range endpoints allow up to 366 days. Week and month buckets are clipped to the requested bounds. Rolling volume is the mean of the seven days ending on a bucket's last included date. |
| Phase 6 analytics evidence | Recompute from completed workouts and eligible sets on each request. Use a MongoDB snapshot across overview reads and preserve the earliest record on a tie. Show lower assistance as the minimum assistance used in eligible sets. Unknown exercise IDs return empty strength or record evidence scoped to the caller. |
| Phase 7 analytics display | Default to the last 30 days in the account time zone. Store presets and custom ranges in the URL. Custom fields show inclusive dates and send an exclusive end to the API. Display the preferred weight unit and preserve native counts and durations. |
| Phase 7 strength selection | List exercises with weighted record evidence, including archived exercises with workout history. Use daily points for the selected range and preserve gaps. Chart tables carry values and provenance, and the activity grid links to the selected day's history. |
| Phase 8 template defaults | Store ordered sets, optional folder and notes, and exercise labels for unavailable entries. Copy defaults into a fresh incomplete draft. Resolve curated starters from the installed exercise catalog. |
| Phase 8 goal and award rules | Weekly goals use Monday through Sunday and monthly goals use a full calendar month in the time zone captured at creation. Reps use weighted, bodyweight, or assisted sets. Earn one personal-record award per exercise and workout with a strict improvement and one UTC streak award at 3, 7, 14, or 30 consecutive days. Archived goals retain valid past awards. |
| Phase 9 account settings | Edit the display name. Keep the email as the login and recovery address until a verified address-change flow is in scope. Use the existing account preferences and literal workout search, adding historical exercise names to searchable titles. |
| Phase 9 credentials and deletion | Password change and recovery revoke all sessions and outstanding recovery tokens. Use optional Resend delivery through the native HTTPS API with a verified sender. Account deletion requires the current password and blocks writes before retryable background cleanup. |
| Phase 9 downloads | Export completed workout set rows in CSV with canonical units and formula-safe text. Export the profile, workouts including drafts, owned exercises, templates, and goal definitions as versioned JSON. Derived analytics and awards can be recalculated from the exported training data and goal definitions. |
| Phase 10 browser and auth policy | Keep a same-origin frontend and API. Reject foreign browser origins on writes before parsing. Keep exact Origin checks for cookie and password actions, and allow direct bearer clients to omit Origin. Use a same-origin content policy that permits the interface's inline styles. |
| Phase 10 ingress and rate limits | Default to the socket peer for client identity. Deployments can explicitly allowlist proxy addresses or CIDRs. Keep per-process rate counters and add a normalized-account login budget. Verify real HTTPS ingress and shared counters when the deployment topology is available. |
| Phase 11 comparison | Use a compiled loopback app, an isolated synthetic dataset, and fresh Chromium contexts for cold routes. Compare the same dataset shape, commands, and hardware. Keep API formats, owner scope, and metric definitions stable. |
| Phase 12 verification | Keep the existing Vitest, React Testing Library, Supertest, and Playwright layers. Add a pinned test-only axe adapter for browser accessibility checks. Exercise the complete journey against the built app and an isolated MongoDB replica set. Record automated and keyboard coverage separately from manual assistive-technology and deployment verification. |
| Phase 13 deployment | Package the same-origin app and server runtime dependencies in one image. Run local MongoDB on a private Compose network, and use a managed TLS replica set for hosted environments. Keep environment secrets outside the build context. Keep CI focused on verification with separate application and container jobs. Rehearse restore and rollback with synthetic data before touching hosted resources. |
| Phase 14 release audit | Cross-check the actual Express route inventory and OpenAPI. Keep the reference catalog release import explicit and insert-only. Capture the compiled UI with synthetic accounts and sets logged through the API. Record browser and accessibility evidence with the environments tested. |
| Canonical integer grams and UTC instants | Convert user-entered units at the boundary. Group workouts by completion day in the user’s selected IANA timezone. Weeks start Monday. Goal calendars keep the timezone captured at creation. |
| Separate staging and production data | MongoDB local/test uses a single-node replica set. An Atlas-compatible replica set is the deployment option. Password recovery runs only with a verified mail configuration. |
| Initial scale assumptions | Single deployment region and a moderate personal workload. Profile at least a 2,000-workout account and a multi-account fixture. Choose measured performance budgets in Phase 11 on named hardware and documented dataset. |

The release quality targets include WCAG 2.2 AA, responsive layouts starting at 320 CSS px, reproducible install and build, stable APIs, correct analytics across timezone and unit changes, and tenant isolation verified with real MongoDB. The release needs real evidence for analytics, access control, backup and restore, dependency review, and deployment readiness.

## Required stack by boundary

- Client uses React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, React Router, TanStack Query, Zustand, React Hook Form, Zod, Chart.js, and react-chartjs-2.
- API uses Node.js, Express, TypeScript, Mongoose, JWT, bcrypt, Zod, Helmet, Express Rate Limit, and structured logging. Native JSON logging is the baseline. Add a logger package only if it solves an observed operational need.
- MongoDB persists account and training data. Vitest, React Testing Library, Supertest, and Playwright cover verification. Docker, Docker Compose, and GitHub Actions deliver the local and CI workflows.
- ESLint and Prettier support the required lint and formatting checks. Select their configurations against the installed TypeScript and framework versions. Adopt runtime or date tooling beyond this stack only for a documented gap.

See [architecture](ARCHITECTURE.md), [data model](DATABASE_SCHEMA.md), [API contract](API_CONTRACT.md), [design system](DESIGN_SYSTEM.md), and [implementation roadmap](IMPLEMENTATION_PLAN.md) for details.

[Node.js release schedule](https://nodejs.org/en/about/previous-releases) · [Vite 8 runtime requirements](https://vite.dev/blog/announcing-vite8.html)
