---
name: book-reader-phase-08
description: Execute BookReader Phase 08: Performance, accessibility and offline hardening.
---

# Phase 08 — Performance, accessibility and offline hardening

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Profile cold start, first page, rapid page turns, memory and battery on real devices.
- Bound caches and release render resources.
- Test offline operation and file URI behaviour.
- Add accessible labels, touch target sizing, contrast and reduced-motion behaviour.
- Handle lifecycle pause/resume and Android back navigation.
Acceptance: measured results and device details recorded; no critical crashes or data loss in test scenarios.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
