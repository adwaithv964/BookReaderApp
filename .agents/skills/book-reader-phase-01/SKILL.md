---
name: book-reader-phase-01
description: Execute BookReader Phase 01: Project foundation.
---

# Phase 01 — Project foundation

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Scaffold or adapt Ionic React + TypeScript + Vite project safely.
- Choose package manager based on existing lockfile; do not mix managers.
- Add Capacitor using compatible, pinned versions.
- Set stable app name and proposed appId only after user confirmation if absent.
- Add scripts for dev, typecheck, lint, test and build.
- Add minimal app startup and environment configuration.
Acceptance: clean install from lockfile, typecheck and production web build pass; Capacitor config is valid; no native SDK required locally.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
