# RepMetrics engineering instructions

- Start each phase by reading [project context](PROJECT_CONTEXT.md), [roadmap](IMPLEMENTATION_PLAN.md), [progress](PROGRESS.md), and the design documents for the work. Announce the objective, workspace state, planned changes, files, dependencies, risks, assumptions, and acceptance criteria.
- Work through one approved phase at a time. Verify the phase and update the project memory before asking for approval to start the next. Phase 0 is documentation and discovery only.
- Inspect existing files and call sites before changing them. Preserve working behavior and keep edits scoped. Record ambiguous requirements and the chosen assumptions before acting on them.
- Verify actual versions, peer dependencies, and APIs. Use the approved stack. Explain the need for additional tooling before adopting it. Keep a lockfile once npm workspaces exist.
- Validate inputs with strict Zod schemas, scope database operations to the authenticated owner, and serialize explicit response models. Derive analytics from real, completed workout records and label development fixtures and seeds.
- Keep credentials, cookies, access and reset tokens, password hashes, and user workout notes out of logs and committed files. Use environment configuration and document names and requirements without values.
- Run applicable lint, TypeScript, test, build, and integration checks. Record exact commands, results, failures, skipped checks, and prerequisites in [TEST_REPORT.md](TEST_REPORT.md). Diagnose failures, fix their causes, and rerun affected checks. Never invent data or verification results.
- Update the API contract and OpenAPI description alongside endpoint changes. Update schema, architecture, design, progress, known issues, and changelog as affected. Mark planned contracts as verified only when backed by implementation and tests.
- Request explicit authorization before pushing, creating paid resources, or deploying publicly. Document unavailable integrations as blockers and continue independent work within the approved phase.
