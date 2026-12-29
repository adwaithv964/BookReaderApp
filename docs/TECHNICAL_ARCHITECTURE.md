# Technical Architecture — BookReader

## 1. Proposed stack
- Ionic React + TypeScript + Vite.
- Capacitor Android.
- PDF.js for initial PDF rendering, subject to Android WebView performance and licensing review.
- IndexedDB for library metadata and reading state; use a tested wrapper such as Dexie if justified.
- Capacitor Preferences for small user preferences only.
- Android document picker / Storage Access Framework via a maintained Capacitor plugin or a small audited native plugin.
- GitHub Actions for cloud Android builds.

Do not add all dependencies at once. Verify maintenance status, license, Android compatibility, bundle size and security before choosing packages.

## 2. Layer boundaries
- `features/library`: book list, import workflow, metadata.
- `features/reader`: reader screen, controls, page viewport.
- `features/reader/rendering`: PDF adapter and page bitmap/canvas lifecycle.
- `features/reader/page-turn`: animation interface and implementations.
- `features/reading-data`: progress, bookmarks, notes.
- `platform/files`: Android file picker and file access adapter.
- `platform/storage`: IndexedDB persistence.
- `shared`: UI primitives, errors, logging and utilities.

Actual folder layout must be reconciled with the existing repository before creating files.

## 3. PDF rendering
- Render only visible page and a small configurable neighbour window.
- Bound the bitmap cache by memory budget.
- Cancel stale render jobs on rapid navigation.
- Use device pixel ratio carefully; cap render scale on low-memory devices.
- Keep text crisp at normal reading zoom.
- Support password-protected PDF prompts where the chosen library allows it.
- Handle corrupt, encrypted, scanned/image-only and very large files.
- Do not assume browser file URLs persist across app restarts. Validate the selected Android file-access strategy and persist a durable URI or copy into app-private storage only with clear storage implications and user consent.

## 4. Page-turn engine
Create a renderer-independent interface:
- `goToPage(index)`
- `nextPage()`
- `previousPage()`
- `setTransitionMode(mode)`
- `setReducedMotion(enabled)`

Initial modes:
- slide/fade fallback.
- simulated curl.
- enhanced curl with shadow and page curvature if performance permits.

Do not implement a fake 3D effect that distorts text or produces inconsistent page dimensions. Benchmark on mid-range Android hardware. Provide a no-animation fallback.

## 5. Persistence model (initial)
`BookRecord`
- id
- stableDocumentReference
- title
- mimeType
- pageCount
- addedAt
- lastOpenedAt
- lastPageIndex
- thumbnailReference (optional)

`Bookmark`
- id
- bookId
- pageIndex
- label (optional)
- createdAt

`ReadingSession`
- id
- bookId
- startedAt
- endedAt
- pagesVisited (optional aggregate)

`ReaderSettings`
- theme
- transitionMode
- brightnessPreference
- reducedMotion
- pageDirection

Use schema versioning and migrations. Avoid storing entire PDF binaries in IndexedDB unless storage behaviour is explicitly tested and justified.

## 6. Security and privacy
- Basic reading works without account or network.
- Request only necessary file permissions.
- Treat imported documents as untrusted input.
- Keep document contents out of analytics and crash logs.
- No remote document upload by default.
- If cloud sync is added, use explicit opt-in, transport encryption, access controls and documented deletion/export behaviour.
- Review third-party SDK data collection and Play Data Safety answers against actual behaviour.

## 7. Performance budgets to establish
Measure on real devices rather than inventing pass values:
- cold app start
- time to first page
- page-turn frame pacing
- memory after opening a large PDF
- battery drain during extended reading
- cache hit rate
- crash-free sessions

Record baseline and target values after Phase 0 device/environment audit.
