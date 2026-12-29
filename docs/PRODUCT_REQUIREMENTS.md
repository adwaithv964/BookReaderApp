# Product Requirements — BookReader

## 1. Product vision
Make user-owned digital documents feel closer to reading a physical book. This is not merely a generic PDF file viewer.

## 2. Target users
People who already have PDF/EPUB books and want a comfortable, distraction-free reading experience on Android.

## 3. MVP scope
### Required
- Import local PDF through Android-compatible document picker.
- Library list with title, file metadata and last-read position.
- PDF rendering with page number navigation.
- Swipe/tap navigation with reliable previous/next behaviour.
- Restore last-read page after app restart.
- Light, dark and sepia/paper themes for app chrome and supported reading surfaces.
- Adjustable brightness overlay/control where technically and platform-permitted.
- Bookmarks.
- Offline operation.
- Graceful handling of permission denial, corrupt files and unsupported documents.

### High-priority differentiator
- Realistic page-turn effect with curl, shadow and edge lighting.
- Provide a reduced-motion / simple transition fallback.
- Animation must not block navigation or make text blurry/unreadable.
- Keep page-curl rendering behind a well-defined interface so it can be replaced or disabled.

### Later features
- EPUB support and reflowable typography.
- Text selection, highlights and notes.
- Search within PDF.
- Reading timer and statistics.
- Optional encrypted cloud backup and cross-device sync.
- Text-to-speech and AI-assisted reading only after core reader stability.

## 4. Explicit non-goals for MVP
- Ebook store or book distribution.
- Hosting or scraping copyrighted books.
- Mandatory user account.
- Uploading personal documents to a backend.
- AI summaries or chat.
- Subscription billing.
- Social feed or public sharing.

## 5. UX principles
- Reading screen is distraction-free.
- Controls appear on tap and auto-hide after a suitable interval.
- Support portrait and landscape.
- Respect Android system back behaviour.
- Support dynamic font scaling in app UI.
- High contrast, touch targets and screen-reader labels.
- Avoid excessive animation and respect reduced-motion preferences.
- No advertisements over the reading page.

## 6. Acceptance criteria
- A user can import and open a local PDF without creating an account.
- A user can navigate forward/backward without skipped or duplicated pages.
- Reopening a book restores the last saved position.
- A document remains available offline according to the selected local file-access strategy.
- Large documents do not require loading all pages into memory.
- Errors are recoverable and clearly explained.
- Core flows pass tests on at least one physical Android device before release.
