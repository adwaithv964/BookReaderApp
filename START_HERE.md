# Start Here — BookReader

## What you are building

A premium-feeling Android reading app that imports a user's own PDF files and presents them with a calm, book-like reading experience: smooth page navigation, optional page-curl effect, paper themes, warm display controls, bookmarks, highlights, notes and saved reading progress.

## First action

Open this folder in Antigravity and run:

`/book-reader-next`

The skill must first inspect the workspace and environment. Phase 0 creates/validates the project foundation and records actual findings. It must not jump to later phases.

## Phase order

| Phase | Outcome |
|---|---|
| 00 | Workspace audit, product brief confirmation, baseline |
| 01 | Ionic React + TypeScript + Capacitor foundation |
| 02 | App shell, navigation and design system |
| 03 | Local library and document import |
| 04 | PDF rendering and reader viewport |
| 05 | Page navigation and realistic page-turn engine |
| 06 | Reading appearance and comfort controls |
| 07 | Progress, bookmarks, highlights and notes |
| 08 | Performance, accessibility and offline hardening |
| 09 | Automated tests and regression QA |
| 10 | Android configuration and cloud AAB build |
| 11 | Play Store assets, privacy and compliance preparation |
| 12 | Release-candidate verification and handover |

Each invocation executes **one phase only**. The next phase requires a new `/book-reader-next` invocation.

## Storage-aware build approach

Prefer web development locally and Android packaging in GitHub Actions. Do not install Android Studio or the Android SDK locally unless the user later chooses to. The workflow must check available disk space before installing large dependencies and must not delete user files to free space.

## Product decisions already set

- Android-first.
- Ionic React + Capacitor.
- Offline-first.
- PDF-first MVP.
- EPUB is a later phase after PDF reliability.
- No account required for basic reading.
- No ads inside the reading surface.
- No cloud upload of personal documents by default.
- Cloud sync is optional and deferred.
