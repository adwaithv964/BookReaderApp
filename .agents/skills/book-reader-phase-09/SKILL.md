---
name: book-reader-phase-09
description: Execute BookReader Phase 09: Automated tests and regression QA.
---

# Phase 09 — Automated tests and regression QA

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Add unit tests for navigation state, persistence, page index bounds and settings.
- Add component/integration tests for library and reader flows.
- Add test fixtures for normal, large, corrupt and password-protected PDFs where feasible.
- Run lint, typecheck, tests and production build.
- Create manual physical-device regression checklist.
Acceptance: all available checks pass or documented blockers are approved; no false claims of test coverage.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
