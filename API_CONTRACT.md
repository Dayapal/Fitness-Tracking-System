# REST API contract

**Status** Health, accounts and settings, exercises, workouts, analytics, personal records, templates, goals, and achievements are implemented with shared Zod contracts and [OpenAPI 3.1.1](docs/openapi.yaml). Recovery email delivery requires a configured sender.

## Conventions

- All paths below are relative to `/api/v1`. Send the signed access JWT with `Authorization: Bearer <token>`. Registration, login, refresh, logout, password actions, and account deletion require the exact configured browser `Origin`. Refresh and logout read the HTTP-only refresh cookie.
- The browser and API share one origin. When auth is configured, API writes and preflights with a foreign Origin or a cross-site Fetch Metadata header return `403 ORIGIN_DENIED` before parsing. Direct bearer clients can omit Origin on routes that use bearer authentication alone. API responses grant no cross-origin access.
- JSON bodies use the identity content encoding. The default limit is 64 KiB, and workout updates allow 96 KiB. Unsupported encoding returns `415` and oversized bodies return `413`.
- JSON success is `{ "data": <payload> }`. List responses add `meta: { limit, nextCursor, hasMore }` at the top level. `204` responses have no body. Export responses are attachments. Auth and export responses use `Cache-Control: no-store`.
- Error responses use `{ "error": { "code": "VALIDATION_ERROR", "message": "Check the submitted fields.", "fieldErrors": { "title": ["Required"] }, "requestId": "..." } }`. `fieldErrors` is optional. `X-Request-Id` is sent on every response. Never expose stack traces, secrets, or persistence objects.
- Use `400` for malformed request syntax, `401` for missing or invalid credentials, `403` for a rejected request origin or a denied action on a visible resource, `404` for a missing or other-owner object, `409` for state or revision conflicts, `415` for unsupported content type, `422` for schema or measurement violations, `429` for rate limits with `Retry-After`, and `503` when a dependency or configured capability is unavailable. Unexpected errors use `500`.
- Default list limit is 25, capped at 100. Opaque cursors encode a version, last sort key, ID tie-breaker, and filter signature. Invalid or incompatible cursors return `400`. Search normalizes and bounds text. Each endpoint exposes an explicit sort allowlist.
- UTC instants use RFC 3339. Analytics `from` and `to` are ISO local dates with an inclusive start and exclusive end. Default is 30 calendar days ending at the next local midnight. For trend endpoints, require `from < to` and cap ranges at 366 days. Client may omit `timezone` to use the account preference. Canonical load fields use integer grams and raw volume fields use gram·reps. Duration is seconds.
- Lifecycle POST actions for workout creation, completion, duplication, and starting from a template require an `Idempotency-Key`. Use an owner-scoped UUID with a 24-hour receipt. Reuse with different content conflicts. Replays return the original status and response representation while the result revision is current. If the resource has changed or been removed, return a `409 IDEMPOTENCY_RESULT_CHANGED` and refresh state. Workflow updates and deletes of workouts use the current revision.

## Health, authentication, and user

| Method and path | Request and behavior | Success |
| --- | --- | --- |
| `GET /health` | Public liveness. Returns `{ "data": { "status": "ok" } }` without a database dependency. | `200` |
| `GET /health/ready` | Public readiness. Runs a bounded MongoDB ping. Returns the liveness envelope on success and `503 SERVICE_UNAVAILABLE` if MongoDB is unconfigured or unavailable. | `200` |
| `POST /auth/register` | Public, trusted origin, `{ email, password, displayName }`. Creates the user and session atomically. Duplicate normalized email returns `409 REGISTRATION_CONFLICT`. | `201` auth DTO |
| `POST /auth/login` | Public, trusted origin, `{ email, password }`. Issues a session and refresh cookie. A wrong password and unknown email both return `401 INVALID_CREDENTIALS`. | `200` auth DTO |
| `POST /auth/refresh` | Cookie, trusted origin. Rotates refresh token. Reuse within five seconds returns `409 REFRESH_IN_PROGRESS` without setting a cookie. The client serializes requests and retries using the browser’s updated cookie. Reuse after the window revokes the session family. | `200` auth DTO |
| `POST /auth/logout` | Cookie and trusted origin. Revokes current session and clears cookie. Safe to retry. | `204` |
| `POST /auth/password/forgot` | Public, trusted origin, `{ email }`. Acknowledge the request before account lookup and delivery. The optional verified sender delivers a 30-minute link for an active account. Unconfigured recovery returns `503 RECOVERY_UNAVAILABLE`. | Empty `202` |
| `POST /auth/password/reset` | Public, trusted origin, `{ token, password }`. Consume a valid 43-character base64url token, revoke all sessions and outstanding reset tokens, and clear the refresh cookie. A syntactically valid unavailable token returns `422 INVALID_RESET_TOKEN`. | `204` |
| `GET /users/me` | Read profile and configuration-safe preferences. | `200` user DTO |
| `PATCH /users/me` | Bearer, either `{ displayName }` or `{ preferences: { units?, timezone?, theme? }, completeOnboarding?: true }`. A preference patch contains at least one field. Completion requires units and an IANA timezone. Repeated completion returns the current account and its original completion time. | `200` user DTO |
| `POST /users/me/password` | Bearer, trusted origin, `{ currentPassword, password }`. Changes the password, revokes all sessions and outstanding reset tokens, and clears the refresh cookie. | `204` |
| `GET /users/me/export` | Bearer, required `format=csv\|json`. CSV streams completed workout set rows in canonical units with formula-safe text. JSON v1 contains profile, workouts, custom exercises, templates, and goal definitions. | `200` attachment |
| `DELETE /users/me` | Bearer, trusted origin, `{ password }`. Marks the account deleting, revokes access, clears the refresh cookie, and starts background cleanup. Password mismatch on deletion or password change returns `403 INVALID_PASSWORD`. | `202` `{ data: { status: "deleting" } }` |

Auth DTO is `{ accessToken, expiresInSeconds, user }`. User DTO is `{ id, email, displayName, preferences: { units, timezone, theme }, onboardedAt, createdAt }`. The access token expires after ten minutes and the refresh session expires thirty days after creation. Refresh preserves the original deadline. Profile reads check the active session and select the authenticated owner. The refresh cookie is `__Secure-repmetrics_refresh` on HTTPS and `repmetrics_refresh` on HTTP loopback. Both are host-only, `HttpOnly`, `SameSite=Lax`, and scoped to `/api/v1/auth`.

Normalize email by trimming and lowercasing. Preserve password characters as entered. Registration requires at least 15 characters and all password inputs are capped at 72 UTF-8 bytes. Registration and login accept JSON and return `422 VALIDATION_ERROR` on schema failure. Registration permits 8 requests per client IP per 15 minutes and login permits 10. Login also limits unsuccessful attempts for a normalized email to 12 per 15 minutes per process. Refresh and logout each permit 60 requests per client IP per minute. Rate-limited responses return `429 RATE_LIMITED` with `Retry-After`. Auth routes and `GET /users/me` return `503 AUTH_UNAVAILABLE` when auth is unconfigured.

## Exercise catalog and workouts

| Method and path | Request and behavior | Success |
| --- | --- | --- |
| `GET /exercises` | Signed-in catalog plus owned active entries. `q` (literal name or Sanskrit name), `muscle`, `equipment`, `category`, `difficulty`, `measurementType`, `scope`, `library` (`bodyweight`\|`gym`\|`yoga`), `trainingType`, `movementPattern`, `sort` (`name`\|`difficulty`\|`muscle`\|`newest`), `limit`, and `cursor`. Default sort is normalized name, then ID. | `200` list |
| `GET /favorites/ids` | Owner's saved exercise IDs for fast card toggle state (up to 500). | `200` `{ data: string[] }` |
| `GET /favorites` | Owner's paginated saved exercises (skips archived/unavailable items). | `200` list |
| `POST /favorites` | `{ exerciseId }`. Verify exercise exists and is visible to owner; idempotent upsert. | `201` `{ data: { exerciseId } }` |
| `DELETE /favorites/:exerciseId` | Remove saved exercise for owner. Safe to retry. | `204` |
| `GET /yoga/poses` | Authenticated yoga poses & pranayama list (`library=yoga`). Supports `q` (English or Sanskrit), `difficulty`, `trainingType`, `movementPattern`, `sort`, `limit`, `cursor`. | `200` list |
| `GET /yoga/routines` | Authenticated list of curated yoga routines with optional `category` and `difficulty` filters and resolved pose `exerciseId` links. | `200` array in `data` |
| `GET /yoga/routines/:routineKey` | Routine sequence detail with durations, sides, breath cues, transitions, precautions, and pose guide links. | `200` routine DTO |
| `GET /plans/starters` | List **18** starter training plans across `home` (5), `gym` (7), and `yoga` (6). Optional `category` filter. | `200` array in `data` |
| `GET /plans` / `POST /plans` | List owned editable plans, or copy a starter plan into the owner's workspace (`{ starterKey, name? }`). | `200` / `201` |
| `GET/PATCH/DELETE /plans/:planId` | Read, update name/schedule/completion flags, or delete an owned training plan. | `200` / `204` |
| `GET /analytics/yoga` | Owner-scoped yoga & mobility session count, total timed hold duration, poses practiced, consistency %, and recent sessions (separated from strength volume). | `200` summary |
| `GET/POST /admin/content/exercises`, `PATCH /admin/content/exercises/:exerciseId` | RBAC-protected (`role === "admin"`) catalog content management including publication status and attribution updates. Returns `403 ADMIN_REQUIRED` for non-admin accounts. | `200` / `201` |
| `POST /exercises` | Create a private custom entry. Return a `Location` header for the new resource. | `201` exercise DTO |
| `GET /exercises/:exerciseId` | Read visible active entry. Workout detail history uses its snapshots. | `200` exercise DTO |
| `PATCH /exercises/:exerciseId` | Edit an owned custom entry using a nonempty partial body. Validate muscles against the resulting entry. An exercise used in a saved workout returns `409 EXERCISE_MEASUREMENT_LOCKED` for measurement changes. | `200` exercise DTO |
| `DELETE /exercises/:exerciseId` | Archive owned custom entry. | `204` |
| `GET /workouts` | Completed history with optional literal `q` search across titles and logged exercise names, `exerciseId`, inclusive local `from`, exclusive local `to`, `timezone`, `sort=newest\|oldest`, `limit`, and `cursor`. Time zone defaults to the account preference. | `200` workout summary list |
| `GET /workouts/active` | Return active draft or `data: null`. | `200` |
| `POST /workouts` | `{ title? }`. Create a draft. An existing draft returns `409 ACTIVE_DRAFT_EXISTS`. | `201` workout DTO |
| `GET /workouts/:workoutId` | Read owned draft or completed workout. | `200` workout DTO |
| `PATCH /workouts/:workoutId` | `{ revision, title?, notes?, exercises?, startedAt?, completedAt? }`. Exercise array updates replace the bounded array in one save and reuse entry IDs. Completion timestamp edits apply to completed history only. Server derives duration. | `200` workout DTO |
| `POST /workouts/:workoutId/complete` | `{ revision }`. Validate draft and transition with server time. | `200` workout DTO |
| `POST /workouts/:workoutId/duplicate` | Create a draft with the source title and targets. Generate new entry and set IDs and snapshots. Reset time, notes, RPE, and set completion, and reject unavailable exercises. | `201` workout DTO |
| `DELETE /workouts/:workoutId` | `If-Match` with the quoted decimal revision. Delete owned resource from active data and invalidate evidence. | `204` |
| `GET /exercises/:exerciseId/performance` | Completed training in newest order with `limit` and `cursor`. Archived exercises remain available here when the account has completed sets for them. | `200` list of exercise performance records |

Exercise DTO fields are `id`, `name`, `primaryMuscle`, `secondaryMuscles`, `equipment`, `category`, `difficulty`, `instructions`, `measurementType`, and `isCustom`. Measurement values are `weighted`, `bodyweight`, `assisted`, and `timed`. Workout summaries include `id`, `title`, optional `workoutType` (`strength`\|`yoga`\|`mobility`), `startedAt`, `completedAt`, `durationSeconds`, and `exerciseCount`. Workout detail adds `status`, `revision`, `notes`, and ordered `exercises`. Entry input contains `entryId`, `exerciseId`, and `sets`. Set input contains `setId`, `completed`, and applicable `reps`, `loadGrams`, `assistanceGrams`, `seconds`, `restSeconds`, `rpe`, and optional `side` (`left`\|`right`\|`both`). Responses add server-controlled exercise snapshots. Exercise performance records include workout ID, title, completion time, and matching entries with their completed sets.

Completed weighted sets require reps and positive load, assisted sets require reps and nonnegative assistance, bodyweight sets require reps, and timed sets require seconds. Optional rest ranges from 0 to 3,600 seconds and RPE ranges from 1 to 10. Keep at least one completed set when finishing or editing history. A workout can contain up to 50 exercise entries, 30 sets per entry, 300 total sets, and 2,000 note characters. Entry and set UUIDs are unique within their respective groups. A stale revision returns `409 WORKOUT_CONFLICT`. Completion times and durations are null in drafts. Finished durations can span up to seven days, and the server rejects future instants. All workout responses use `Cache-Control: no-store`.

Exercise writes accept the DTO fields other than `id` and `isCustom`. `equipment` is an array of one to four distinct values, with `none` allowed only by itself. `instructions` is an array of one to eight plain-text steps, each up to 280 characters. Custom entries use the active account as owner. A shared catalog write returns `403 CATALOG_READ_ONLY`. A missing, archived, or other account's private entry returns `404 EXERCISE_NOT_FOUND`. A duplicate active name in the same account returns `409 EXERCISE_NAME_CONFLICT`. A concurrent edit returns `409 EXERCISE_CONFLICT` when the document changes during the write.

`q` is a literal name substring with case and repeated whitespace normalized. `muscle` matches the primary muscle or a secondary muscle. `scope` accepts `all`, `catalog`, and `custom`. An opaque cursor is tied to the account and filters and can be reused to fetch the next sorted page. A malformed cursor or mismatch returns `400 INVALID_CURSOR`.

## Analytics and records

| Method and path | Request | Response `data` |
| --- | --- | --- |
| `GET /analytics/overview` | `from`, `to`, `timezone`, `bucket=week\|month` | `range`, `totals` (`workouts`, `volumeGramReps`, `durationSeconds`, `recordEvents`), `measurements`, `previousPeriod`, `streaks`, `consistency`, `series`, up to three `recentWorkouts`, and `muscleSummary`. |
| `GET /analytics/strength` | Date range and required `exerciseId` | `range`, `exerciseId`, and consecutive daily `points` with `date`, `maxLoadGrams`, `estimatedOneRepMaxGrams`, `volumeGramReps`, `observations`, `maxLoadSource`, and `estimatedOneRepMaxSource`. Each non-null source has `workoutId` and `setId`. |
| `GET /analytics/muscles` | Date range and optional `muscle` | `range`, `distribution`, `weekly` with `allocatedVolumeGramReps` and workout frequency per muscle. |
| `GET /analytics/activity` | Date range | `range` and consecutive `days` of `{ date, workouts, durationSeconds, volumeGramReps, measurements }`. |
| `GET /records` | Optional `exerciseId`, `kind`, pagination | Current best record entries with source workout or set. |
| `GET /records/timeline` | Date range, optional `exerciseId`, `kind`, pagination | New record events, each including `kind`, `workoutId`, `setId?`, `exerciseId`, `exerciseName`, `value`, `weightBucketGrams?`, `occurredAt`, and `estimated`. |

All calls require bearer authentication and return `200` on success with `Cache-Control: no-store`. The account timezone is used by default. An inclusive start and exclusive end select local days. Supply one boundary to derive a 30-day window from it, or omit both to end at tomorrow's local midnight. Invalid ranges return `422 INVALID_DATE_RANGE`. Trend buckets return clipped `from` and `to` boundaries, workout counts, duration, volume, and the seven-day rolling volume mean ending on the bucket's last included date. Comparisons return `current`, `prior`, `change`, and `percentChange`, which is null if the prior value is zero.

The measurement summary preserves set and rep counts for weighted, bodyweight, and assisted modes, the lowest recorded assistance or null, and set counts and seconds for timed exercises. Strength points with no eligible observations use null values and sources, and zero observations and volume. Muscle frequency counts each workout once per involved muscle.

The Phase 7 views send the account time zone and explicit local calendar dates. Custom date fields display an inclusive last day, which the client advances by one day before sending `to`. Chart values are converted from canonical grams and gram·reps at display time. Strength and record links open source workouts, and the activity grid opens history for a selected date.

Current records and timeline share `maxLoad`, `estimatedOneRepMax`, `maxRepsAtLoad`, `bestSetVolume`, and `bestWorkoutVolume` kinds. Values use grams, reps, or gram·reps according to kind. `weightBucketGrams` applies to the rep record, and workout volume records omit `setId`. Results sort by newest completion time and workout ID, then exercise ID, kind, and load bucket. Cursors are scoped to the endpoint, signed-in account, and filters. A mismatch returns `400 INVALID_CURSOR`. Read definitions and empty-data semantics in [ARCHITECTURE.md](ARCHITECTURE.md).

## Templates, goals, and achievements

| Method and path | Request and behavior | Success |
| --- | --- | --- |
| `GET /templates` | Owner list with `q`, `folder`, and pagination. | `200` list |
| `GET /templates/starters` | Seven curated routines with the current exercise catalog and availability. | `200` array in `data` |
| `POST /templates` | `{ name, folder?, notes?, exercises }` or `{ starterKey, name? }` to copy a starter. | `201` template DTO |
| `GET /templates/:templateId` | Read private template. | `200` template DTO |
| `PATCH /templates/:templateId` | `{ revision, name?, folder?, notes?, exercises? }`. Array order is exercise order. | `200` template DTO |
| `DELETE /templates/:templateId` | Delete private template with `If-Match` revision. | `204` |
| `POST /templates/:templateId/start` | Copy the routine into an incomplete active draft with a UUID `Idempotency-Key`. Return `409 ACTIVE_DRAFT_EXISTS` when another draft is active. An unavailable exercise returns `422 EXERCISE_UNAVAILABLE`. | `201` workout DTO |
| `GET /goals` | Optional `status=active\|achieved\|expired\|archived` and pagination. | `200` list with progress |
| `POST /goals` | `{ name, type, target, exerciseId?, windowStart, windowEndExclusive }`. Capture the account timezone. | `201` goal DTO |
| `GET /goals/:goalId` | Read goal with progress and deadline. | `200` goal DTO |
| `PATCH /goals/:goalId` | Update name or archive goal. A materially new target or window requires a new goal to preserve history. | `200` goal DTO |
| `DELETE /goals/:goalId` | Delete owned goal and its dependent award evidence. | `204` |
| `GET /achievements` | Filter by `kind` and paginate newest first. | `200` list |

Template DTO is `{ id, revision, name, folder, notes, exercises, updatedAt }`. The ordered entries accept `exerciseId` and default `sets`. A set accepts the applicable `reps`, `loadGrams`, `assistanceGrams`, `seconds`, and `restSeconds`. The response includes `name`, `measurementType`, and `available` for each entry. Archived references stay visible. Write conflicts return `409 TEMPLATE_CONFLICT`. The existing workout limits apply.

Goal DTO includes the request fields plus `id`, `exerciseName?`, `timezone`, `status`, `observedValue`, `progressPercent`, `achievedAt?`, and `archivedAt?`. Weekly goals use Monday through Sunday and monthly goals use a full calendar month. Other windows can span 1 to 366 local days. The start is inclusive and the end is exclusive. An active goal may be scheduled for the future. Progress caps at 100 and `observedValue` retains the raw value. An archive uses `{ archive: true }` and preserves valid evidence before the archive time.

Achievements include `id`, `kind` (`personalRecord`, `consistency`, or `goal`), `achievementKey`, `name`, `earnedAt`, and `evidence` with a source workout and optional set, exercise, goal, record kind, or streak length. History orders by newest award time and ID. Templates, goals, and achievement lists use account-scoped cursors tied to their filters.

[OpenAPI 3.1.1 specification](https://spec.openapis.org/oas/v3.1.1.html)
