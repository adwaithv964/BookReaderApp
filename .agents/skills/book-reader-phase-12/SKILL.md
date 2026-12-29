---
name: book-reader-phase-12
description: Execute BookReader Phase 12: Release candidate and handover.
---

# Phase 12 — Release candidate and handover

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Run full release-candidate regression on physical Android device.
- Verify fresh install, upgrade, offline reading, file access, large PDFs, page navigation and progress restoration.
- Verify AAB metadata and signing configuration without exposing secrets.
- Produce final release notes, known issues and owner action list.
- Present Play Console steps in exact order.
- Stop before upload, review submission or production rollout; require explicit user approval.
Acceptance: release-candidate report is complete, all critical blockers resolved or explicitly accepted, and user receives deployment handover.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
