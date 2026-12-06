# RepMetrics

RepMetrics is a fitness and workout tracking platform for logging strength training. The roadmap includes strength analytics, routines, and goals.

## Project status

RepMetrics has account onboarding, an exercise library, a workout log, reusable templates, training goals, achievement history, and an analytics dashboard. Metrics come from completed training. The health screen is at `/status`. [Progress](PROGRESS.md) and [verification](TEST_REPORT.md) record the current phase and evidence.

The foundation uses React, Vite, Tailwind CSS, Express, TypeScript, and Mongoose in npm workspaces. The [roadmap](IMPLEMENTATION_PLAN.md) tracks authentication, workout features, and delivery.

## Local development

Install the Node.js version pinned in [`.node-version`](.node-version) and use its bundled npm. From the workspace root, run:

```text
npm ci
npm run build:shared
```

Run `npm run dev:server` and `npm run dev:client` in separate terminals. Open the Vite URL printed in the client terminal. Its default is `http://127.0.0.1:5178`. Requests under `/api` proxy to the loopback API on port 3001 by default. Run `npm run build:shared` again after editing a shared contract.

### Database setup

For a local single-node replica set, install `mongod`, create the `.local/mongo` directory, and start the following command from the workspace root:

```text
mongod --replSet repmetrics --bind_ip 127.0.0.1 --port 37017 --dbpath .local/mongo
```

In a separate terminal, run `npm run db:init` to initialize the loopback replica set and wait for the primary. Copy `.env.example` to `.env` and set `MONGODB_URI` to a MongoDB URI for host `127.0.0.1`, port `37017`, a development database, and query parameter `replicaSet=repmetrics`. Keep this replica set bound to loopback for local development.

The server reads `.env` from the workspace root and honors variables already set in the environment. `API_HOST` is the bind address and `API_PORT` is the listener port. Start MongoDB before the API when `MONGODB_URI` is set. An empty `MONGODB_URI` allows standalone API liveness checks and produces an unavailable readiness response. See the [OpenAPI description](docs/openapi.yaml) for both routes.

### Authentication setup

With the replica set running, set `MONGODB_URI`, `APP_ORIGIN`, and `AUTH_JWT_SECRET` in `.env` or the environment. Set `APP_ORIGIN` to the frontend's browser origin without a trailing slash. Generate the signing key from at least 32 random bytes with Node.js crypto and encode it as base64url. Restart the API and open `/register` or `/login` from the frontend. Leave both auth settings empty to run health-only mode. Production authentication requires an HTTPS browser origin.

Authenticated startup ensures account and training collections and indexes. The database account needs permissions for owner-scoped reads, writes, and purge. Keep `TRUSTED_PROXY_CIDRS` empty for direct and local traffic. For a reverse proxy, set a comma-separated list of its actual addresses or CIDRs, restrict direct access to the API listener, and have the ingress overwrite incoming forwarding headers. Rate limits use process-local counters. [Express proxy documentation](https://expressjs.com/en/guide/behind-proxies.html)

Password recovery is optional. Set `RESEND_API_KEY` and `RECOVERY_FROM_EMAIL` to enable it. Use a sender address on a Resend-verified domain and a server-side key with sending access. The app sends a 30-minute link from its configured origin using the Resend Email API. Both variables can be left empty for local development. [Resend domain verification](https://resend.com/docs/dashboard/domains/introduction) · [Send Email API](https://resend.com/docs/api-reference/emails/send-email)

### Exercise catalog

Point `MONGODB_URI` at your development database and run `npm run seed:exercises` from the workspace root. The seed imports 59 categorized exercises with original step-by-step text. Rerunning it keeps existing catalog IDs, and custom user entries are outside the seed's write scope. Sign in and open **Exercises** to browse, filter, and create your own entries.

The shared catalog is imported explicitly. Use a reviewed reference-data import in the delivery workflow before releasing a production catalog. Setup cues are original, and classification checks used the ACE exercise directory as a reference. [ACE Fitness exercise library](https://www.acefitness.org/resources/everyone/exercise-library/)

### Log a workout

Open **Workouts** and start a draft. Pick exercises, enter set values, and mark sets complete. The draft saves automatically while connected and can be resumed from workspace navigation. A rest interval on a completed set starts the timer. Finish after completing at least one set to add the session to history. Open a completed workout to edit it, copy its set targets into a new draft, or delete it. Expand **Previous performance** on an exercise in the active editor to see completed sets from past sessions.

### Templates and goals

Open **Templates** to create a routine or copy one of the seven catalog-backed starters. Edit its default sets, reorder the exercises, and start a workout from the saved template. Open **Goals** to set a target and track progress in your saved time zone. The **Achievements** view links awards to the workouts that earned them.

### Profile, downloads, and account deletion

Edit your name from **Profile**. Use **Preferences** for weight units, time zone, password changes, and downloads. Appearance is in the workspace header. CSV contains completed workouts and sets in canonical units. JSON also contains drafts, profile, custom exercises, templates, and goals. Account deletion requires the current password, signs you out, and removes owned data in background batches that resume on startup. Workout history can search by title or exercise name.

### Analytics API

Use **Overview** for training metrics and recent workouts, **Analytics** for trends, strength, and muscle activity, **Calendar** for daily sessions, and **Records** for milestones. Set the reporting period with a preset or custom dates. Open **View chart data** to inspect table values and workout sources.

Authenticated clients can read the overview, activity, strength, and muscle routes under `/api/v1/analytics` and personal records under `/api/v1/records`. Analytics uses the completion day in the account's time zone by default. Volume uses integer gram·reps and includes only completed weighted sets. The API contract documents range options, units, and record provenance. [API contract](API_CONTRACT.md)

### Checks and production build

```text
npm run lint
npm run format:check
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

Set `REPMETRICS_TEST_MONGODB_URI` in the test terminal to a credential-free loopback replica-set URI to include the database-backed cases in `npm test` and `npm run test:e2e`. The suites use and clean up uniquely named databases. Without that variable, database-dependent cases skip.

`npm start` serves the built frontend and `/api/v1` from the same origin on the API port. Set `NODE_ENV` to `production` and inject the production `MONGODB_URI` through the deployment environment. Terminate HTTPS at the production ingress. The deployment runbook is tracked in Phase 13.

## Project documents

| Document | Contents |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Engineering rules and verification gates |
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | Product scope, assumptions, and stack |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | Phases, dependencies, and acceptance criteria |
| [PROGRESS.md](PROGRESS.md) | Completed work and next steps |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Components, analytics formulas, and security strategy |
| [API_CONTRACT.md](API_CONTRACT.md) | Versioned API routes and payloads |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | MongoDB models, ownership, indexes, and data lifecycle |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Themes, navigation, charts, and accessibility |
| [TEST_REPORT.md](TEST_REPORT.md) | Actual discovery checks and planned test coverage |
| [KNOWN_ISSUES.md](KNOWN_ISSUES.md) | Current environment gaps and risks |
| [CHANGELOG.md](CHANGELOG.md) | Phase history |
