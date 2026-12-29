---
name: book-reader-phase-04
description: Execute BookReader Phase 04: PDF rendering.
---

# Phase 04 — PDF rendering

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Integrate a maintained PDF.js version after checking license and Android WebView compatibility.
- Implement PDF adapter with page count, render page, cancel render and cleanup.
- Render visible page and limited adjacent pages only.
- Add loading/error/password-protected/corrupt-file handling where supported.
- Measure large PDF memory use and first-page latency.
Acceptance: test multiple PDFs including large and malformed samples; no unbounded page bitmap retention; page content remains legible.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
