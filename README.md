# BookReader — Antigravity Sequential Development Kit

A guided, phase-by-phase build kit for an offline-first Android book reader using **Ionic React + Capacitor**.

## Important: this is a development skill pack, not a prebuilt APK

The skills instruct Antigravity to inspect the workspace, build the application incrementally, test each phase, and stop for approval before moving on. It does not contain a finished application or a precompiled Android package.

## Why Ionic React + Capacitor

- Reuses the React + Capacitor workflow already used in the Auralis project.
- Avoids installing the full Android Studio IDE on a laptop with limited free disk space.
- Android release builds can run in GitHub Actions (cloud CI).
- The app remains an Android application with a native Capacitor shell.

**Storage reality:** cloud builds remove the need to keep Android Studio and the Android SDK locally, but local web dependencies, browser tooling and source files still need disk space. A local native build still requires Android SDK/Gradle components.

## Start here

1. Extract this ZIP completely. Do not open the ZIP as a compressed archive.
2. Open the extracted `BookReader-Antigravity-Kit` folder in Antigravity.
3. Read `START_HERE.md`.
4. Run `/book-reader-next` in Antigravity.
5. Let it inspect the workspace and execute Phase 0 only.
6. Review the result. Then run `/book-reader-next` again for the next phase.
7. Do not ask it to execute all phases in one run.

## Workflow commands

- `/book-reader-next` — inspect workflow state and execute the next uncompleted phase only.
- `/book-reader-audit` — inspect implementation and report gaps without making changes.
- `/book-reader-release-check` — perform the pre-release checklist; do not publish or upload anything.
- `/book-reader-phase-XX` — invoke an individual phase if needed (XX = 00 to 12).

## Non-negotiable engineering rules

- Inspect before editing. Do not assume the repository is empty or overwrite existing work.
- Preserve working features and configuration.
- Use small, reviewable changes.
- Run relevant tests, lint, typecheck and build after each phase.
- Do not claim a test passed unless the command was actually run and its output checked.
- Do not commit, push, sign, upload, publish, or incur paid cloud costs without explicit user approval.
- Keep the core reading experience offline-first. User documents stay local by default.
- Do not upload PDFs/EPUBs to a server for rendering.
- Never bundle copyrighted books or provide unauthorized book downloads.
- Avoid collecting personal data unless required and explicitly documented.

## Default technical direction

- Ionic React + TypeScript + Vite
- Capacitor Android
- PDF: start with a maintained PDF.js integration; benchmark on target Android devices
- EPUB: add Readium Web only after the PDF MVP is stable and compatibility is validated
- Local persistence: IndexedDB for document metadata/progress; Capacitor Preferences for small settings
- File access: Capacitor-compatible file picker / Android Storage Access Framework integration, selected after compatibility review
- Optional cloud: defer until local-first MVP is stable
- CI: GitHub Actions for Android AAB build

See `docs/TECHNICAL_ARCHITECTURE.md` and `docs/PLAY_STORE_RELEASE.md`.
