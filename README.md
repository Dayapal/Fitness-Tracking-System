# RepMetrics

RepMetrics is a strength-training log with workout history, exercise templates, training goals, and progress analytics. Log sets as you train, finish the session, then trace a chart or personal record back to the workout that produced it.

![RepMetrics training overview with workout totals, goals, and volume and frequency charts](docs/screenshots/dashboard.png)

The screenshots show the compiled app running with synthetic accounts and workouts recorded through its API.

| Public landing | Mobile workout editor |
| --- | --- |
| ![RepMetrics landing page with sign-in and account creation](docs/screenshots/landing.png) | ![Mobile workout editor showing a saved draft and strength set controls](docs/screenshots/mobile-workout.png) |

## Features

- **Workout logging** with resumable drafts, set validation, optional unilateral (L/R/Both) tracking, a rest timer, previous performance, editable completed history, and **Guided Training Mode** (`/app/workouts/active/guided`).
- **Explore & Learn** (`/app/explore`) with **163 curated entries** (**53** Bodyweight / No-Equipment, **73** Gym Equipment, **37** Yoga & Pranayama), 44 verified open-license Wikimedia Commons demonstration images, 3 oEmbed-verified YouTube click-to-load tutorials, sorting, Sanskrit search, **Saved Exercises** (`/app/explore/saved`), and one-click **Add to workout**.
- **Yoga & Mindfulness** (`/app/yoga`) with poses, **7** Pranayama breathing guides (with precautions), **10** ready-to-follow routines, **Guided Yoga Mode** (hold countdown, Left/Right transitions, real timed session logging excluded from strength volume), and dedicated **Yoga & Mobility Practice** analytics.
- **Training Plans & Templates** with **18** starter plans across Home (5), Gym (7), and Yoga (6) (`/app/plans`), editable weekly schedules, **7** gym starter templates, **6** goal types, and achievements tied to workout evidence.
- **Analytics** for volume, frequency, duration, strength estimates, muscle distribution, calendar activity, personal records, and separate yoga/mobility consistency. Accessible tables expose chart values and source sessions.
- **Admin CMS** (`/app/admin/content`, RBAC `role === "admin"`) for catalog publishing status and media counts.
- **Account settings** with unit, timezone, and appearance preferences, exports, configurable password recovery, and password-confirmed account deletion.

## Run it locally

### Docker Compose

Requires Docker Engine or Docker Desktop with Compose and the Node.js version in [`.node-version`](.node-version). From the repository root, run:

```sh
node -e "require('node:fs').writeFileSync('.env.compose', 'AUTH_JWT_SECRET=' + require('node:crypto').randomBytes(32).toString('base64url') + String.fromCharCode(10), { flag: 'wx', mode: 0o600 })"
docker compose --env-file .env.compose up --build --wait --wait-timeout 120
docker compose --env-file .env.compose exec -T app node server/dist/exercises/seed-cli.js
```

Open [the local app](http://127.0.0.1:4300) and create an account. The third command loads reference exercises for the local stack and can be rerun. Keep `.env.compose` for future starts. To stop the services while retaining data, run `docker compose --env-file .env.compose down`. [Deployment and operations](docs/DEPLOYMENT.md)

### Native development

1. Install the pinned Node.js version and MongoDB. From the repository root, run `npm ci` and `npm run build:shared`.
2. Create `.local/mongo`. Start a loopback replica set with the command below, then run `npm run db:init` in another terminal.
3. Copy [`.env.example`](.env.example) to `.env`. Set `MONGODB_URI` to `mongodb://127.0.0.1:37017/repmetrics_dev?replicaSet=repmetrics`, `APP_ORIGIN` to `http://127.0.0.1:5178`, and `AUTH_JWT_SECRET` to a canonical base64url key generated from at least 32 random bytes. Keep optional email recovery settings blank for local work.
4. Run `npm run seed:exercises` from the repository root to load the catalog.

```sh
mongod --replSet repmetrics --bind_ip 127.0.0.1 --port 37017 --dbpath .local/mongo
```

Open two terminals at the repository root.

**Backend**

```sh
cd server
npm run dev
```

**Frontend**

```sh
cd client
npm run dev
```

Open [the Vite frontend](http://127.0.0.1:5178).

For a same-origin preview, run `npm run build` and `npm start`. Set `APP_ORIGIN` to `http://127.0.0.1:3001` for this preview. [Production settings and catalog import](docs/DEPLOYMENT.md)

## Architecture

```mermaid
flowchart LR
  Browser[React workspace] -->|Same-origin HTTP API| API[Express server]
  Contracts[Shared Zod contracts] --- Browser
  Contracts --- API
  API -->|Owner-scoped Mongoose queries| DB[(MongoDB replica set)]
```

- **Client** uses React, Vite, Tailwind CSS, Radix UI primitives, React Router, TanStack Query, Zustand, React Hook Form, and Chart.js.
- **API** uses Express and Mongoose with explicit response models and strict request validation. Private resources are scoped to the signed-in owner. Access JWTs are short-lived and refresh cookies rotate against persisted sessions.
- **Persistence** uses MongoDB transactions for workout completion and evidence revisions, one active draft per account, and retry-safe lifecycle operations.
- **Analytics** counts completed workouts, stores weighted volume in integer gram·reps, and groups sessions by the account's IANA time zone. Editing or deleting evidence updates the corresponding results.

[Architecture decisions and calculations](ARCHITECTURE.md) · [API contract](API_CONTRACT.md) · [OpenAPI description](docs/openapi.yaml) · [Database schema](DATABASE_SCHEMA.md) · [Design system](DESIGN_SYSTEM.md)

## Verification

Start the local replica set and set `REPMETRICS_TEST_MONGODB_URI` to `mongodb://127.0.0.1:37017/?replicaSet=repmetrics` in the test shell. Automated integration and browser tests use isolated disposable databases.

```sh
npm run lint
npm run format:check
npm run typecheck
npm test -- --pool=threads --maxWorkers=1 --hookTimeout=45000 --testTimeout=45000
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e -- --workers=1 --timeout=150000
```

Set `REPMETRICS_E2E_MODE=compiled` to test the build. Set `REPMETRICS_E2E_BROWSER=firefox` or `webkit` to select another installed engine. The GitHub Actions workflow defines the hosted verification and container checks. [CI workflow](.github/workflows/ci.yml) · [Test report](TEST_REPORT.md)

To reproduce the local performance fixture, build the app and run `node server/scripts/profile-performance.mjs` with the same test URI and Chromium installed. The script uses 2,600 synthetic workouts and reports API timings and browser resources. [Measurements](TEST_REPORT.md#2026-12-06--phase-11-performance-optimization)

## Project status

The release was audited locally. Hosted verification, a production HTTPS deployment, and live recovery delivery remain environment checks. [Known limitations](KNOWN_ISSUES.md)

[Project context](PROJECT_CONTEXT.md) · [Roadmap](IMPLEMENTATION_PLAN.md) · [Progress](PROGRESS.md) · [Changelog](CHANGELOG.md) · [Engineering instructions](AGENTS.md)
