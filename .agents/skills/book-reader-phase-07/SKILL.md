---
name: book-reader-phase-07
description: Execute BookReader Phase 07: Progress, bookmarks, highlights and notes.
---

# Phase 07 — Progress, bookmarks, highlights and notes

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Persist last-read page and restore it.
- Add bookmarks with optional labels.
- Add reading session tracking only with clear privacy boundaries.
- Add text selection/highlight/notes only if supported reliably by the PDF engine; otherwise document limitations and defer.
- Add database schema versioning and migration tests.
Acceptance: data survives restart and upgrade; deletion behaviour is clear; no document text is sent to analytics.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
