# Deploy and operate RepMetrics

Use the same-origin Express image for staging and production. Plan one application instance initially so authentication limits share one process. Use separate databases, origins, signing keys, and recovery settings per environment. The local Compose stack provides a disposable replica set for development and release rehearsal.

## Run the local Compose stack

Use Docker Engine or Docker Desktop with the Compose plugin. Install the repository's pinned Node version to run the commands that generate configuration. From the repository root, create a local key once. The command fails if the file already exists.

```sh
node -e "require('node:fs').writeFileSync('.env.compose', 'AUTH_JWT_SECRET=' + require('node:crypto').randomBytes(32).toString('base64url') + String.fromCharCode(10), { flag: 'wx', mode: 0o600 })"
docker compose --env-file .env.compose config --quiet
docker compose --env-file .env.compose up --build --wait --wait-timeout 120
```

Open `http://127.0.0.1:4300` or use `/status` to confirm both probes. Keep `.env.compose` private and retain the same key on restarts. Set `REPMETRICS_LOCAL_PORT` in that file if the host port is occupied. Compose updates the origin to match that port. The Docker image's internal port stays 3001.

The initialization service elects a primary before the app starts. MongoDB has a named volume and is reachable only on the private Compose network. The app runs as a non-root user with a read-only root filesystem and exposes HTTP on host loopback. Local Compose disables live recovery delivery by leaving the mail configuration unset.

To load the development reference catalog, run the existing opt-in importer inside the app container. It inserts only reference exercise records and can be run again.

```sh
docker compose --env-file .env.compose exec -T app node server/dist/exercises/seed-cli.js
docker compose --env-file .env.compose down
```

Compose keeps the data volume when brought down. The local database uses no authentication and is suitable for synthetic or development data.

## Configure GitHub Actions

The [CI workflow](../.github/workflows/ci.yml) runs on pull requests, pushes to `main`, and manual dispatch. The verification job uses the locked npm dependencies, runs lint, format, type check, Vitest with an isolated replica set, the production build, and Playwright against the compiled app. The container job builds and starts the Compose stack, checks both health endpoints and the landing page, and confirms the app user is non-root. It removes the disposable volume on exit.

Use the `verify` and `container` jobs as required checks when configuring branch protection. The workflow uses read-only repository permission and performs verification locally on the runner.

## Set up the staging and production database

1. Use MongoDB Atlas or a managed replica set with transactions and TLS. Create separate application database names and database users per environment. Keep the application's network access limited to its outbound address or private connection. Use the provider's generated TLS connection URI with the intended database name. Store it as `MONGODB_URI`. [Atlas connection instructions](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)
2. Grant the app user `readWrite` on its application database for normal writes, collection and index creation on startup, and the deletion worker. Use separate operator identities for backup and restore with access bounded to their respective roles and targets. Check permissions through staging startup and a real register, train, and delete workflow. [MongoDB database roles](https://www.mongodb.com/docs/manual/reference/built-in-roles/)
3. Enable encrypted backups with the retention and recovery objectives agreed for the environment. Test the chosen provider's restore path before accepting production writes. Verify compatibility with the previous application release and the versions in the lockfile.
4. Start with an empty application database or a verified restore. The server ensures collections and indexes explicitly. Treat changes to indexes and stored data as release steps and rehearse them on staged data first. Import the reference catalog before enabling traffic if the release includes bundled exercises and starters.

## Build and start the production image

Build from an approved commit after both CI jobs pass. Record the source commit, image digest, configuration revision, and database recovery point. Promote the same image digest from staging to production. Retain the previous image and its configuration.

```sh
docker build --tag repmetrics:"$(git rev-parse --short HEAD)" .
```

Use [the production environment template](../.env.production.example) to configure the host's secret manager. Supply `MONGODB_URI`, `APP_ORIGIN`, and `AUTH_JWT_SECRET` for the authenticated app. `APP_ORIGIN` is the exact public HTTPS origin without a path or trailing slash. Generate the signing key from at least 32 random bytes in canonical base64url. Set both `RESEND_API_KEY` and `RECOVERY_FROM_EMAIL` for optional recovery, using a verified sender in the selected environment. Keep the key stable during a normal rollout and treat key rotation as a separate session-affecting operation. In the following commands, `REPMETRICS_RELEASE_IMAGE` is the actual image name pinned by digest and `REPMETRICS_ENV_FILE` is the protected host path.

To provision the curated exercises, confirm the intended database and run the explicit reference import with the release image. This one-off container needs the database connection but publishes no port. The import inserts missing shared records in a transaction, preserves existing catalog IDs and field values, and leaves account data untouched. A repeat against a complete catalog reports zero inserts. Review future edits to existing catalog entries as data migrations.

```sh
docker run --rm --env-file "$REPMETRICS_ENV_FILE" "$REPMETRICS_RELEASE_IMAGE" \
  node server/dist/exercises/seed-cli.js --reference-catalog
```

For a same-host reverse proxy, keep the restricted environment file outside the checkout and bind the container to loopback.

```sh
docker run --detach --name repmetrics --init --restart unless-stopped \
  --env-file "$REPMETRICS_ENV_FILE" --publish 127.0.0.1:3001:3001 \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  --log-driver local --log-opt max-size=10m --log-opt max-file=5 \
  --stop-timeout 15 "$REPMETRICS_RELEASE_IMAGE"
```

Terminate TLS at the ingress and forward browser requests for the SPA and `/api/v1` to the same process. Keep the API listener reachable only by the ingress. Have the proxy overwrite forwarded client identity headers. If rate limiting should use the client's address, configure `TRUSTED_PROXY_CIDRS` to the actual ingress socket addresses observed by Express and verify it in staging. On a bridged host, the address seen in the container can be the Docker gateway. Keep redirects and HSTS scoped to the production hostname. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies.html)

Before sending normal traffic, check the HTTPS landing page, asset requests, deep SPA routes, and both health endpoints. Use a synthetic staging account to verify sign-in, a completed workout, analytics, and sign-out through the ingress. Confirm Secure cookies, expected origin checks, request IDs, and client-IP attribution. Exercise email recovery in staging when enabled. Route traffic only after readiness and smoke checks pass.

## Health, logs, and alerts

| Signal | Check and initial response |
| --- | --- |
| Liveness | `GET /api/v1/health` returns 200 while Express can answer. Use as the process probe. Check restarts, startup diagnostics, and port mapping on failure. |
| Readiness | `GET /api/v1/health/ready` returns 200 after a bounded MongoDB ping or 503 when unavailable. Use to remove the instance from routing and as the image health check. Inspect primary election, allowlists, DNS, and connection capacity when readiness drops. |
| Request failures and latency | Collect JSON stdout and stderr by release and environment. Group by route template, HTTP status, and duration. Alert initially on repeated readiness failures and sustained server errors, then set latency and saturation thresholds from staging and real traffic. |
| Database and backup | Monitor CPU, memory, storage headroom, connections, replication health, backup age, and restore rehearsal results. Route alerts to the deployment owner. |
| Authentication and recovery | Track sustained 429s, rate patterns, and provider delivery failures without storing request payloads or address values. Use request IDs to correlate a support report with the API logs. |

Rotate host logs and restrict access and retention. Preserve the application's redaction in upstream proxy and monitoring configuration. Avoid storing raw request bodies, workout notes, reset links, cookies, Authorization headers, or connection strings in support output. Configure alert delivery separately for staging and production.

## Backup and restore

Prefer managed, encrypted snapshots with point-in-time recovery where the chosen tier supports it. Set and record recovery point and recovery time objectives before launch. For an initial rehearsal, target at most 24 hours of data loss and a two-hour restore, then measure and adjust. Store backups separately from the application host, document retention and deletion windows, and limit restore access. Run a restore before the first release and after material schema or database changes. [Atlas Cloud Backup](https://www.mongodb.com/docs/atlas/backup/cloud-backup/overview/)

For a logical dump of one database, stop application writes before the dump. Logical archives made during writes can span inconsistent times. Use a checked version of MongoDB Database Tools. Store each connection URI under `uri` in its own restricted YAML config file outside the repository. In the commands below `REPMETRICS_BACKUP_CONFIG` and `REPMETRICS_RESTORE_CONFIG` point at those files, and `REPMETRICS_BACKUP_ARCHIVE` points at a protected output path. Replace the example database names with the confirmed source and a new restore namespace.

```sh
mongodump --config "$REPMETRICS_BACKUP_CONFIG" --db repmetrics \
  --archive="$REPMETRICS_BACKUP_ARCHIVE" --gzip
mongorestore --config "$REPMETRICS_RESTORE_CONFIG" --archive="$REPMETRICS_BACKUP_ARCHIVE" \
  --gzip --nsInclude='repmetrics.*' --nsFrom='repmetrics.*' --nsTo='repmetrics_restore.*' --stopOnError
```

1. Record the archive timestamp, source release, MongoDB version, tool version and SHA-256. Encrypt the archive and restrict access. For an Atlas restore, select an isolated target and record the snapshot or recovery timestamp.
2. Compare source and restored collection counts and key indexes, including token TTL, the one-draft constraint, and workouts' owner/date index. Run the intended image against the isolated target with a fresh signing key and recovery delivery disabled. Verify owner isolation, one completed workout, and analytics against known records.
3. Record elapsed restore time and data loss against the recovery objectives. Before a production cutover, follow the incident plan for accounts changed, reset, or deleted after the recovery point. Invalidate restored sessions and outstanding reset tokens through an approved operation. Keep original data available for investigation until the restore is accepted.
4. Keep the restore drill's artifacts encrypted and retire the temporary target when the review is complete. [MongoDB Database Tools backup guide](https://www.mongodb.com/docs/manual/tutorial/backup-and-restore-tools/)

## Roll back a release

1. On sustained readiness failures, elevated server errors, or a verified regression, pause the rollout, take the new instance out of ingress routing, and preserve the release metadata and redacted logs.
2. Compare the current database changes with the previous image's schema and indexes. If compatible, stop the failing image gracefully and launch the previous approved digest and its environment configuration. Keep the active database and signing key for a code-only rollback. Short maintenance downtime is acceptable for the single-instance rollout.
3. If data or index changes prevent an image rollback, pause writes. Use the verified snapshot or archive in an isolated recovery target, validate it with the prior image, and get approval for the recovery point and any data loss before switching the URI. An image replacement cannot reverse database writes.
4. Verify readiness, the HTTPS landing and a deep route, sign-in, workout history, and an analytics result. Restore traffic and watch the readiness, error and latency signals. Record the failure, action, and recovery time.
