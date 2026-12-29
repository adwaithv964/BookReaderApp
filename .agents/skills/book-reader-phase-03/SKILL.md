---
name: book-reader-phase-03
description: Execute BookReader Phase 03: Local library and document import.
---

# Phase 03 — Local library and document import

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Audit current Capacitor file access options and plugin maintenance/licensing.
- Implement Android-compatible PDF selection through Storage Access Framework or vetted plugin.
- Define durable document reference strategy; validate URI persistence after process restart.
- Store metadata in IndexedDB; do not store full file blobs without a measured reason.
- Add duplicate handling, rename/display title, remove-from-library semantics.
Acceptance: select a local PDF, display it in library, close/reopen app and verify document access; handle permission denial and missing files.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
