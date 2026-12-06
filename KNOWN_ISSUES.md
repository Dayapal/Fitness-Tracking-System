# Known issues and open risks

The items below track environment gaps and design decisions to verify as implementation proceeds.

| Item | Status and follow-up |
| --- | --- |
| Dependencies in later phases | Phase 2 bcrypt hashing and comparison work on Windows x64. Production Linux installation and the remaining frontend dependencies await their respective phases. |
| Local MongoDB availability | The dedicated loopback replica set was verified and stopped after the smoke test. Start it from the [README](README.md) for database-backed development. The pre-existing MongoDB Windows service was not used. |
| Container runtime | Docker CLI, Desktop binary at the standard path, and Docker service were not available in the Windows checks. WSL2 Ubuntu is installed and stopped. Container execution is unverified and becomes a build-verification dependency in Phase 13. |
| Atlas and recovery delivery | Atlas is optional for local work. The recovery workflow uses a test sender in integration checks. Live delivery awaits a Resend API key and verified sender domain. |
| Date grouping | Workout history and analytics use local calendar dates. The analytics suite covers UTC and a New York DST transition. Additional zones, skipped calendar dates, and timezone database parity across deployment environments remain broader verification work. |
| Analytics and achievement scale | Records replay workout history on read. Achievement projections replay history when evidence changes and reuse the materialized revision between changes. Long-history and many-goal profiling is scheduled for Phase 11. |
| Shared device and draft recovery | Pending edits use same-browser storage and can be lost if storage is blocked or cleared. Multiple editing tabs on one device share the local pending copy. Other devices resume the saved server revision. |
| Rate limits and ingress | Direct peer and explicitly trusted proxy behavior passed local checks. Per-IP and per-account limits use process-local counters, so replicas and restarts affect enforcement. The temporary account budget can affect a legitimate user during repeated failed logins. A shared store, actual proxy chain and client-IP accuracy, and TLS ingress need deployment verification. |
| Authorization and concurrency | Private writes use the active account guard and workout writes keep their revision checks and lifecycle receipts. Multi-instance throughput, rate-limit storage, and ingress identity remain deployment verification work. |
| Catalog release import | Phase 4 provides an opt-in, development-only catalog seed. The production reference-data import and operator runbook remain release work. |
| Catalog search scaling | Literal substring search is scoped and bounded. Query plans and indexes for a larger catalog await Phase 11 profiling. |
| Accessibility | Chromium checks cover keyboard navigation, focus retention during chart filtering, the calendar's date controls, HTML chart tables, and 320 CSS px reflow. Screen-reader walkthroughs, additional browsers, and a full WCAG audit remain verification work. |
| Deployment readiness | Hosting, TLS ingress, secret rotation, least-privilege database roles, backup retention, restore and rollback, capacity limits, and monitoring thresholds need actual environments and rehearsal evidence in later phases. |
