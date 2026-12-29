---
name: book-reader-phase-00
description: Execute BookReader Phase 00: Workspace audit and baseline.
---

# Phase 00 — Workspace audit and baseline

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Inspect current workspace, system, disk space and available toolchain.
- Confirm no existing project files will be overwritten.
- Confirm Ionic React + TypeScript + Vite + Capacitor approach.
- Establish actual baseline commands and test status.
- Create/refresh workflow state with findings.
- Do not install Android Studio or Android SDK locally.
Acceptance: environment and repository audit documented; risks and prerequisites listed; no unrelated files changed.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
