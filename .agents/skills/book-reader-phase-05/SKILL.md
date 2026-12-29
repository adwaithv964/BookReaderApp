---
name: book-reader-phase-05
description: Execute BookReader Phase 05: Page navigation and page-turn engine.
---

# Phase 05 — Page navigation and page-turn engine

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Implement reliable next/previous, swipe, tap zones and page number navigation.
- Add renderer-independent page transition interface.
- Implement simple transition first, then simulated curl with shadow/curvature if performance permits.
- Add reduced-motion and disable-animation fallback.
- Cancel stale page requests during rapid swipes.
Acceptance: no skipped/duplicated pages in rapid navigation tests; smoothness measured on a physical Android device; fallback always works.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
