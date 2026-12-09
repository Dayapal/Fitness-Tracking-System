# Known issues and open risks

The items below track environment gaps and design decisions to verify as implementation proceeds.

| Item | Status and follow-up |
| --- | --- |
| Runtime platforms | Windows x64 tests and the Linux amd64 image rehearsal verified bcrypt and the locked workspace dependencies. Recheck the image and native modules on any additional deployment architecture. |
| Local MongoDB availability | The dedicated loopback replica set was verified and stopped after the smoke test. Start it from the [README](README.md) for database-backed development. The pre-existing MongoDB Windows service was not used. |
| Container runtime | The Linux image and Compose stack passed a local rehearsal in a disposable Ubuntu WSL2 distribution. The Windows host has no standing Docker installation. Running Compose requires a Docker Engine or Docker Desktop with its Compose plugin. |
| Atlas and recovery delivery | Atlas is optional for local work. The recovery workflow uses a test sender in integration checks. Live delivery awaits a Resend API key and verified sender domain. |
| Date grouping | Workout history and analytics use local calendar dates. Tests cover UTC, spring and fall New York DST transitions, and midnight in a half-hour-offset zone. Additional zones, skipped calendar dates, and timezone database parity across deployment environments remain verification work. |
| Analytics and achievement scale | Overview cache misses, most current record types, timeline reads, and stale achievement projections still replay workout history. Phase 11 measured a 2,000-workout owner on the local replica set. Sparse status filters can scan several goal batches to fill a page. Higher-volume and multi-instance performance need environment-specific measurements. |
| Shared device and draft recovery | Pending edits use same-browser storage and can be lost if storage is blocked or cleared. Multiple editing tabs on one device share the local pending copy. Other devices resume the saved server revision. |
| Interrupted session rotation | Repeated full-page navigation in dev testing interrupted a refresh after the server consumed the prior cookie. If the browser loses the replacement cookie during navigation, signing in starts a new session. |
| Rate limits and ingress | Direct peer and explicitly trusted proxy behavior passed local checks. Per-IP and per-account limits use process-local counters, so replicas and restarts affect enforcement. The temporary account budget can affect a legitimate user during repeated failed logins. A shared store, actual proxy chain and client-IP accuracy, and TLS ingress need deployment verification. |
| Authorization and concurrency | Private writes use the active account guard and workout writes keep their revision checks and lifecycle receipts. Multi-instance throughput, rate-limit storage, and ingress identity remain deployment verification work. |
| Catalog release import | The compiled CLI verified an explicit, insert-only import against isolated MongoDB. Operators need to run it against the intended staged or production database to provide bundled exercises and starters. |
| Catalog search scaling | Literal substring search is scoped and bounded. The Phase 11 fixture focuses on workout and goal history. Catalog search with a much larger reference dataset still needs measurement. |
| Accessibility | Chromium passed the expanded axe checks, 320 CSS px reflow, and keyboard navigation. The local Playwright engines also verified the user journey. Full WCAG verification, manual screen-reader walkthroughs, and Safari on physical Apple devices remain open. |
| Deployment readiness | The synthetic backup, restore, and image rollback were verified locally. Hosted GitHub Actions, registry promotion, Atlas database roles and backup policy, real TLS ingress, monitoring thresholds, and live operations need staging evidence. |
