---
name: book-reader-phase-10
description: Execute BookReader Phase 10: Android configuration and cloud AAB build.
---

# Phase 10 — Android configuration and cloud AAB build

Read `AGENTS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/TECHNICAL_ARCHITECTURE.md` and current `workflow/STATE.md`.

## Tasks
- Inspect actual Capacitor Android project and determine compatible Java, Gradle, Android Gradle Plugin and SDK versions.
- Configure applicationId, versioning, app label, icons, permissions and network security.
- Prepare GitHub Actions cloud build with pinned compatible toolchain.
- Store signing material only in GitHub encrypted secrets; never commit it.
- Build AAB and upload as workflow artifact only after user authorizes use of signing secrets.
- Do not install Android Studio/SDK locally.
Acceptance: reproducible cloud AAB build, artifact metadata checked, release build installed and tested on a physical device. No Play upload.

## Execution rules
- Inspect before editing and preserve existing work.
- Implement only this phase.
- Explain planned changes and risks before editing.
- Run relevant checks and record exact command output/evidence.
- Update `workflow/STATE.md`.
- Stop at phase boundary. Do not continue automatically.
- Do not commit, push, sign, upload or publish without explicit user approval.
