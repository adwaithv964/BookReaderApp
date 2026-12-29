# Workflow State

Status: IN PROGRESS

Current phase: 12
Last completed phase: 11
Next action: run `/book-reader-next`

## Environment audit
- Audit date: 2026-12-29 (updated in Phase 10)
- OS: Microsoft Windows 11 Home Single Language (10.0.26300, 64-bit)
- Memory: 15.73 GB total visible RAM, 4.61 GB free at Phase 00 audit
- Available disk space: Drive `C:` — **55.46 GB free** after Phase 10 (`android/` generated, zero local Android SDK/Studio installed)
- Android toolchain (from generated `android/`): **Gradle `8.14.3`**, **AGP `8.13.0`**, **Java `21`**, **`minSdk 24`**, **`compileSdk/targetSdk 36`**, **`versionCode 1`**, **`versionName 0.1.0`**, plugins: `@capacitor/app@8.1.3`, `@capacitor/preferences@8.0.2`, plus custom audited `BookDocumentPlugin.java`
- Node version: `v22.23.4` (`C:\Program Files\nodejs\node.exe`)
- Package manager: **`npm` `10.9.9`** (user-confirmed; `package-lock.json` generated and verified via `npm ci --dry-run`)
- Other CLI tools: `git` `2.46.2.windows.1`, `gh` `2.83.1` (2025-11-13), `java` `openjdk 21.0.13.1` LTS (`JAVA_HOME=C:\Program Files\Microsoft\jdk-21.0.13.103-hotspot\`), `javac` `21.0.13.1`, `python` `3.13.1`; `gradle` NOT FOUND; `adb` NOT FOUND
- Android env vars: `ANDROID_HOME` `<not set>`, `ANDROID_SDK_ROOT` `<not set>` (Android Studio/SDK intentionally not installed locally)
- Existing project files: Kit files + Phase 01 Ionic React + TypeScript + Vite + Capacitor foundation (`package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `capacitor.config.ts`, `ionic.config.json`, `index.html`, `.gitignore`, `.env.example`, `src/`). No `android/` directory generated yet.
- Existing Capacitor version/config: `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` pinned at `8.7.2` (Node `>=22.0.0`). `capacitor.config.ts` sets `appId: 'com.bookreader.app'` (placeholder until final domain before Play release), `appName: 'e-BookReader'`, `webDir: 'dist'`.
- Git status: Initialized (`## No commits yet on main`; all files untracked; `node_modules/` and `dist/` ignored via `.gitignore`).
- Existing tests/build commands: `dev`, `typecheck`, `lint`, `test`, `test:watch`, `build`, `preview`, `cap:sync`

## Architecture & baseline confirmation
- Confirmed stack direction: **Ionic React + TypeScript + Vite + Capacitor Android** (offline-first, PDF-first MVP).
- Build strategy: Local web development and tests; cloud Android AAB packaging via GitHub Actions (`.github/workflows/android-release.yml` template to be finalized in Phase 10). No local Android Studio/SDK installation.
- Overwrite safety: Zero kit files were overwritten.
- Pinned Phase 01 versions (chosen for Node 22 + peer compatibility):
  - Runtime: `react@19.3.1`, `react-dom@19.3.1`, `@ionic/react@9.1.2`, `@ionic/react-router@9.1.2`, `react-router@7.18.8`, `react-router-dom@7.18.8`, `ionicons@8.1.1`, `@capacitor/core@8.7.2`, `@capacitor/android@8.7.2`.
  - Dev: `@capacitor/cli@8.7.2`, `vite@8.4.6`, `@vitejs/plugin-react@6.4.0`, `typescript@5.9.3`, `eslint@10.17.0`, `@eslint/js@10.0.1`, `typescript-eslint@8.79.0`, `eslint-plugin-react-hooks@7.1.1`, `eslint-plugin-react-refresh@0.5.8`, `globals@17.15.1`, `vitest@5.1.2`, `@testing-library/react@16.3.3`, `@testing-library/jest-dom@8.0.0`, `jsdom@31.3.0`, `@types/react@19.3.4`, `@types/react-dom@19.3.0`.
- Why not latest majors for 3 packages: `@capacitor/cli@9.2.1` requires Node `>=24`, `typescript-eslint@8.79.0` requires TS `<6.1.0`, and `@ionic/react-router@9.1.2` requires `react-router(-dom)` `<8` (`>=7.15.0`).

## Risks & prerequisites
- **Disk space (Healthy):** `C:` has **`50.32 GB` free**. Keep dependencies lean and continue cloud AAB builds unless local SDK is explicitly desired.
- **Uncommitted Git repo (Medium):** Git is initialized on `main` with remote `origin` set to `https://github.com/adwaithv964/BookReaderApp.git` (**PUBLIC**, empty). Commit/push gate status is tracked under Phase 03 verification below.
- **Android SAF URI persistence gap (Fixed in source — pending physical device verification):** Replaced `@capawesome/capacitor-file-picker@8.1.1` (`ACTION_GET_CONTENT`, removed unused package) with custom audited `BookDocumentPlugin.java` using `Intent.ACTION_OPEN_DOCUMENT` + `FLAG_GRANT_PERSISTABLE_URI_PERMISSION` + `takePersistableUriPermission` + header-only reads + `verifyAccess` + `releasePermission`. Android `content://` URIs stream via `Capacitor.convertFileSrc()` without base64 heap copies. Real-device restart test still required after first cloud APK/AAB build.
- **Upstream transitive advisory (Low — unreachable in built bundle):** `supply-chain-risk-auditor` flagged `domutils@3.2.2` (6 DoS advisories: `GHSA-42h4-gpjh-8xhf`, `GHSA-67qx-9g9r-35qr` HIGH; `GHSA-5pwf-qwq7-cwxj`, `GHSA-f3vc-4w2g-4762`, `GHSA-pvqx-4ghw-x6gp`, `GHSA-qx47-vpjg-465w` MODERATE; fixed in `4.1.0`) pulled transitively via `@ionic/react@9.1.2` -> `@stencil/react-output-target@1.9.0` -> `html-react-parser@5.2.17` -> `html-dom-parser@5.1.8` -> `htmlparser2@10.1.0`. Verified `@ionic/react` imports only `@stencil/react-output-target/runtime` and zero `domutils` symbols exist in `dist/assets/*.js`. Monitor upstream `@stencil/react-output-target` / `htmlparser2@12`.
- **Placeholder `appId`:** `com.bookreader.app` is a user-confirmed placeholder; finalize the unique brand package name before the first Google Play release.
- **Bundle chunk warning (Low):** `vite build` reports `dist/assets/index-DP9gUOxd.js` at `1,365.36 kB` (`305.55 kB` gzip) due to un-split Ionic core bundle; plan code-splitting and bundle review in later phases (02/08).
- **Testing prerequisite (later phases):** At least one physical Android device will be needed to benchmark PDF rendering, page-turn smoothness, offline URI persistence, and release-candidate QA (no `adb` currently installed locally).
- **Play Store / CI prerequisite (Phase 10–11):** GitHub encrypted secrets for Android keystore/signing, Play Console account, privacy policy URL, and current target API verification.

## Phase 00 verification evidence
- Workspace root & file tree inspected via PowerShell `Get-ChildItem -Recurse -Force -File` (27 kit files, no app code/configs).
- OS, RAM, disk space, toolchain versions, and env vars inspected via PowerShell (`Get-CimInstance`, `Get-PSDrive`, `Get-Command`, `[Environment]::GetEnvironmentVariable`).
- Git checked via `git status --short --branch` -> exit non-zero (`fatal: not a git repository`). Note: user subsequently initialized Git before Phase 01.
- Typecheck / lint / test / build: Not applicable in Phase 00.

## Phase 01 verification evidence
- `npm install --no-audit --no-fund`: `added 333 packages in 7m`, `EXIT=0`, free disk `10.51 GB` -> `9.93 GB`.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0`.
- `npm test` (`vitest run`): `Test Files 1 passed (1)`, `Tests 2 passed (2)`, `Duration 3.97s`, `EXIT=0`.
- `npm run build` (`vite build`): `194 modules transformed`, built in `242ms`, `dist`: `1359.5 KB`, `EXIT=0` (Vite chunk-size warning >500 kB on `index-*.js`, `305.55 kB` gzip).
- `npx cap config --json`: `EXIT=0` (`appId: "com.bookreader.app"`, `appName: "e-BookReader"`, `webDir: "dist"`, `@capacitor/cli: "8.7.2"`).
- `npm ci --dry-run --no-audit --no-fund`: `EXIT=0` (lockfile valid; reported 33 optional platform `@rolldown/binding-*` entries on dry-run).
- No native Android SDK/Studio installed; `android/` folder not generated yet.

## Phase 02 verification evidence
- Note: initial run caught 2 unused-param ESLint errors in `ErrorBoundary.tsx` and `<Suspense>` wrapping `<Routes>` inside `<IonRouterOutlet>` (fixed by removing the no-op `componentDidCatch` and placing `<Suspense>` inside each `<Route element>` so `<Routes>` stays a direct child of `<IonRouterOutlet>`).
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --reporter=verbose --testTimeout=10000` (`vitest run`): `Test Files 3 passed (3)`, `Tests 9 passed (9)`, `Duration 8.01s`, `EXIT=0`.
  - Verified root `/` -> `/library` redirect, navigation across `Library` / `Settings` / `About`, in-session theme preview (`data-br-theme="sepia"`), Reader hiding primary navigation and toggling controls, unknown-route fallback, `StateView` (`loading` / `empty` / `error` / `permission-denied`) ARIA roles/live regions/actions, and `LibraryPage` state variants.
- `npm run build` (`vite build`): `216 modules transformed`, `804ms`, `EXIT=0`. Route-split chunks: `LibraryPage` (`1.82 kB`), `ReaderPage` (`2.59 kB`), `SettingsPage` (`2.77 kB`), `AboutPage` (`3.49 kB`), `index-*.js` (`1,466.31 kB` raw / `335.19 kB` gzip; Vite >500 kB chunk warning persists from Ionic core).
- Visual browser check at phone/tablet/desktop viewports: **Not yet visually inspected in a browser/device** (CSS responsive rules and safe-area insets are implemented and ready for check).
- No new npm packages added; `C:` free space: `6.11 GB`.

## Phase 03 verification evidence
- Added pinned dependencies: `@capawesome/capacitor-file-picker@8.1.1` (MIT, `@capacitor/core >=8.0.0`), `dexie@4.4.7` (Apache-2.0), dev `fake-indexeddb@6.2.9` (Apache-2.0). `INSTALL_EXIT=0,0`.
- Plugin source audit: inspected `FilePickerPlugin.java` — `pickFiles()` uses `Intent.ACTION_GET_CONTENT` (no `FLAG_GRANT_PERSISTABLE_URI_PERMISSION`); `readData` is forced to `false`; unused `webPath` object URLs are revoked; Android URIs are marked `persisted: false` honestly.
- Bug caught and fixed during testing: `sanitizeDocumentTitle` previously split on `/` for all inputs, which truncated user-entered display titles containing `/` during rename (`bookRepository.test.ts`). Split into `mode: 'filename' | 'displayTitle'` so filenames strip path traversal while display titles preserve `/` and still strip control chars, bidi overrides, and `<`/`>`.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --reporter=verbose --testTimeout=10000` (`vitest run`): `Test Files 7 passed (7)`, `Tests 24 passed (24)`, `Duration 5.91s`, `EXIT=0`.
  - Covered: path traversal/XSS/control/bidi sanitization, `content://` & `session://` URI allowlist, MIME/extension checks, `%PDF-` magic header spoofing rejection, empty/NaN/invalid-URI rejection, Dexie IndexedDB persistence across re-instantiation with no blob storage, unique fingerprint constraint, rename/remove semantics, cancellation/permission-denied fail-secure handling, unpersisted Android URI `relink-required` status, and `LibraryPage` UI import/rename/remove flow.
- `npm run build` (`vite build`): `228 modules transformed`, `351ms`, `EXIT=0`. (`LibraryPage` chunk `120.98 kB` / `39.19 kB` gzip; `index-*.js` `1,467.90 kB` / `335.60 kB` gzip).
- Secrets & insecure-defaults scan (source/config/docs, excluding `node_modules`/`dist`/`.git`/`.agents`): `SECURITY_SCAN_FILES=54 HITS=0` (no private keys, AWS/GitHub tokens, hardcoded credentials, `dangerouslySetInnerHTML`, `eval`/`new Function`, TLS bypass, `.innerHTML =`, `document.write`, CORS `*`, weak hash, `.env`, or keystores).
- `supply-chain-risk-auditor` (`collect.py` + `render.py` on 28 direct + 339 transitive lockfile packages): `COLLECT_EXIT=0`, `RENDER_EXIT=0`.
  - Direct dependencies: **0/28 known advisories**, **0/28 deprecated/yanked**, **0/28 archived**, **0/28 install-time scripts**.
  - Build-time publisher concentration findings (3): `@types/react`, `@types/react-dom`, `fake-indexeddb` (single listed human publisher).
  - OpenSSF Scorecard `Binary-Artifacts < 10`: `@capacitor/android` (8/10), `@capacitor/core` (8/10), `@capacitor/cli` (8/10), `@ionic/react` (9/10), `@ionic/react-router` (9/10), `eslint-plugin-react-hooks` (9/10), `vite` (0/10).
  - Transitive advisories: **1 package flagged** — `domutils@3.2.2` (2 HIGH + 4 MODERATE DoS advisories, fixed in `4.1.0`; upstream via `@ionic/react` -> `@stencil/react-output-target@1.9.0` -> `html-react-parser@5.2.17` -> `html-dom-parser@5.1.8` -> `htmlparser2@10.1.0`). Verified absent from `dist/assets/*.js` (`@ionic/react` imports `@stencil/react-output-target/runtime` only).
- `npm audit`: timed out/stalled against npm registry endpoint and was canceled (not counted as passed).
- Physical Android device SAF import/restart verification: **Not yet tested** (no Android build/device attached yet).

## Phase 04 verification evidence
- Added pinned `pdfjs-dist@6.5.438` (Apache-2.0, Mozilla `pdf.js`, `engines.node >=22.13.0 || >=24`). Uses `legacy/build/pdf.mjs` and local bundled `legacy/build/pdf.worker.min.mjs?url` (no external CDN) for broader Android WebView compatibility.
- Security/offline init flags verified against `pdfjs-dist@6.5.438` `api.d.ts`: `enableXfa: false`, `useWorkerFetch: false`, `disableAutoFetch: true`, `stopAtErrors: false`, local `data` copy (no remote URL fetching). DPR capped at `2`, scale capped at `3`.
- Bounded LRU page cache (`PdfPageCache`): defaults `maxEntries: 5` (visible + `±1` adjacent window) and `maxBytes: 32 MB` RGBA estimate; zeroes evicted canvas dimensions (`width = 0; height = 0`) to release bitmap memory.
- Fixes caught during verification: updated `PDFDocumentProxy` cleanup to `pdf.cleanup(false)` + `pdf.loadingTask.destroy()` (v6 API), removed extra `await` before ternary in `ReaderPage.tsx`, eliminated synchronous `setState` in `useEffect` (`react-hooks/set-state-in-effect`), and pointed `pdfJsAdapter.test.ts` at local `pdf.worker.mjs` `file://` URL for Node fake-worker parsing.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --reporter=verbose --testTimeout=15000` (`vitest run`): `Test Files 10 passed (10)`, `Tests 38 passed (38)`, `Duration 7.64s`, `EXIT=0`.
  - Measured synthetic benchmark (Node/Vitest fake-worker metadata open only): `120-page synthetic PDF (35,060 B) opened in 8.9 ms`.
  - Covered: DPR/scale caps, PDF.js error mapping, empty/corrupt/aborted PDFs, 1-page & 120-page synthetic PDF load/bounds/destroy, LRU eviction/byte budget/canvas release, `ReaderPage` `relink-required`, password prompt/wrong-password/unlock flow, adjacent prefetch, navigation, corrupt error, and unmount `destroy()`.
- `npm run build` (`vite build`): `233 modules transformed`, `409ms`, `EXIT=0`. Emitted offline worker `dist/assets/pdf.worker.min-*.mjs` (`1,327.59 kB`); lazy `ReaderPage` chunk `513.13 kB` (`156.68 kB` gzip); `LibraryPage` `6.99 kB`; `index-*.js` `1,468.50 kB` (`335.70 kB` gzip).
- Not yet verified: actual canvas pixel rasterization on a real browser/Chromium and physical Android WebView memory/first-page latency benchmarks; real encrypted PDF binary fixture.

## Phase 05 verification evidence
- Zero new npm dependencies added.
- Implemented renderer-independent `PageTurnController` (`goToPage`, `nextPage`, `previousPage`, `setTransitionMode`, `setReducedMotion`, `setPageCount`, `getState`, `subscribe`) with strict 0-indexed clamping and `effectiveMode = reducedMotion ? 'none' : transitionMode`.
- Implemented pure gesture/jump helpers (`classifyTapZone`: left 25% prev / center 50% toggle / right 25% next; `classifySwipeGesture`: horizontal dominance + threshold/fast-flick; `parseJumpPageInput`: strict integer bounds).
- Implemented `PageTurnStage` with compositor-only `none` / `slide` / simulated `curl` (perspective rotation + spine crease/edge sheen gradient + shadow; returns cleanly to `transform: none` at rest so PDF text stays crisp) and live `prefers-reduced-motion` listener.
- Wired `ReaderPage` with tap zones, swipe, Prev/Next, jump-to-page input, keyboard shortcuts (`ArrowLeft`/`ArrowRight`/`Home`/`End`/`Escape`), and in-session transition mode selector. Stale PDF renders cancel on `currentPage` change cleanup.
- Fixes caught during verification: eliminated `react-hooks/refs` lint error by initializing `turnState` directly without reading `controllerRef.current` during render; added `noValidate` to the jump-to-page form so accessible `role="alert"` inline validation runs instead of native browser popups.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --reporter=verbose --testTimeout=15000` (`vitest run`): `Test Files 12 passed (12)`, `Tests 46 passed (46)`, `Duration 7.96s`, `EXIT=0`.
- `npm run build` (`vite build`): `236 modules transformed`, `394ms`, `EXIT=0` (`ReaderPage` chunk `518.79 kB` / `158.57 kB` gzip; `index-*.js` `1,468.50 kB` / `335.71 kB` gzip).
- Physical Android device smoothness/frame-pacing benchmark for `curl` vs `slide`: **Not yet measured** (requires real Android device).

## Phase 06 verification evidence
- Added pinned `@capacitor/preferences@8.0.2` (MIT, `@capacitor/core >=8.0.0`). `INSTALL_EXIT=0` (5s).
- Implemented versioned `ReaderSettings` schema (`SCHEMA_VERSION = 1`, key `ebookreader.settings.v1`) with per-field validation/recovery for corrupt JSON or unknown enums and brightness clamping (`[0.4, 1.0]`).
- Upgraded `ThemeProvider` / `themeContext` to hydrate/persist settings asynchronously, apply `data-br-theme`, listen to `prefers-reduced-motion: reduce`, and compute `effectiveReducedMotion` (`system` / `on` / `off`).
- Built full `SettingsPage` comfort controls: app theme (`System`/`Light`/`Cream`/`Sepia`/`Dark`), PDF page tone filter (`Original`/`Soft paper`/`Sepia tint`/`Dark invert`), bounded app-level brightness slider (`40%–100%`, `pointer-events: none` dimming overlay without requesting system-settings permission), page margins (`Compact`/`Comfortable`/`Wide`), best-effort orientation preference (`Auto`/`Portrait`/`Landscape`), default transition (`None`/`Slide`/`Curl`), reduced-motion override, and Reset defaults. Zero medical/eye-protection claims.
- Wired `ReaderPage` to apply persisted settings without losing active page position across theme, filter, margin, or resize changes.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --reporter=verbose --testTimeout=15000` (`vitest run`): `Test Files 14 passed (14)`, `Tests 54 passed (54)`, `Duration 11.39s`, `EXIT=0`.
- `npm run build` (`vite build`): `240 modules transformed`, `517ms`, `EXIT=0` (`SettingsPage` `6.76 kB` / `1.81 kB` gzip; `@capacitor/preferences` web shim `1.19 kB`; `ReaderPage` `519.09 kB` / `158.71 kB` gzip; `index-*.js` `1,479.32 kB` / `339.68 kB` gzip).
- Not yet verified: physical Android orientation locking behavior and visual contrast of `invert-dark` / `sepia` filters on real photographic/scanned PDFs.

## Phase 07 verification evidence
- Zero new npm dependencies added.
- Upgraded Dexie schema cleanly from **v1 → v2** (`books` preserved verbatim; added `bookmarks` with `[bookId+pageIndex]` index and `readingSessions` aggregate-only store; `.upgrade()` normalizes `lastPageIndex` / `pageCount`).
- Added `ReadingDataRepository`: bookmark upsert with sanitized optional labels (`<=120` chars, no duplicate page entries), remove/clear, local-only aggregate `ReadingSessionTracker` (`id`, `bookId`, `startedAt`, `endedAt`, `pagesVisited` — **zero document text, zero analytics**), `getCounts()`, and `clearAllReadingData()` (keeps books & original PDFs).
- Updated `BookRepository`: added clamped `updateReadingProgress()` and transactional cascading delete in `removeBook()` (deletes entry + its bookmarks + sessions; original PDF untouched).
- Wired `ReaderPage` (auto-restore `lastPageIndex`, persist progress on open/turn, bookmark toggle + collapsible Bookmarks panel with optional label, jump, delete, local session tracking), `LibraryPage` (accessible `role="progressbar"` reading progress), and `SettingsPage` (live bookmark/session counts + confirmed clear-reading-data action).
- Text selection, highlights, and inline text notes explicitly **deferred** (canvas-only renderer without PDF.js text layer; scanned PDFs lack text layers).
- Fixes caught during verification: cast mutable record type inside Dexie `.upgrade().modify()`; scoped bookmark save button query to the `Bookmarks` complementary panel in `ReaderPage.test.tsx`.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --testTimeout=15000` (`vitest run`): `Test Files 15 passed (15)`, `Tests 60 passed (60)`, `Duration 7.95s`, `EXIT=0` (includes real Dexie v1 → v2 migration test in `fake-indexeddb`).
- `npm run build` (`vite build`): `241 modules transformed`, `564ms`, `EXIT=0` (`readingDataRepository` `1.90 kB`; `db` `100.18 kB` / `32.16 kB` gzip; `ReaderPage` `522.51 kB` / `159.52 kB` gzip; `index-*.js` `1,480.42 kB` / `339.93 kB` gzip).

## Phase 08 verification evidence
- Added pinned `@capacitor/app@8.1.3` (MIT, `@capacitor/core >=8.0.0`) for Android hardware `backButton` and `appStateChange` pause/resume lifecycle. `INSTALL_EXIT=0` (4s).
- Added `src/platform/lifecycle/appLifecycle.ts`: deterministic `resolveBackAction()` (Reader/Settings/About → `/library`; Library → `exit-app` on native only), `registerAppLifecycleHandlers()` subscribing to Capacitor `appStateChange`/`backButton` plus web `visibilitychange`/`pagehide` fallbacks.
- Wired `AppShell` (back-button handler) and `ReaderPage` (on `br:app-pause`: trims `PdfPageCache` to active page only, flushes progress & reading session; `Escape` closes Bookmarks panel before toggling chrome).
- Accessibility hardening: upgraded `.br-mode-btn` touch target from `36px` to `44px` (`--br-touch-min`); added `src/shared/theme/contrast.test.ts` computing WCAG 2.1 contrast directly from `tokens.css` — all 4 themes (`light`, `cream`, `sepia`, `dark`) passed **`>= 4.5:1`** on all 7 checked token pairs (`ink`, `muted`, `accent`, `accent-contrast` vs `bg`/`surface`).
- Offline bundle audit (`dist/`): `dist_total_size_KB=3423.9`, `html_css_urls=0`; JS URL scan found only library doc/error strings (`tinyurl`, `bit.ly`, `stenciljs.com`, `reactrouter.com`) and PDF.js internal URL-parser test strings (`https://a`, `https://foo.bar`) — zero runtime CDN/analytics URLs.
- `npm run typecheck` (`tsc --noEmit`): `EXIT=0`.
- `npm run lint` (`eslint .`): `EXIT=0` (0 errors, 0 warnings).
- `npm test -- --testTimeout=15000` (`vitest run`): `Test Files 17 passed (17)`, `Tests 67 passed (67)`, `Duration 10.03s`, `EXIT=0`.
- `npm run build` (`vite build`): `245 modules transformed`, `444ms`, `EXIT=0`.

### Performance budget table (real-device vs local baseline)
| Metric | Local baseline (measured) | Physical Android target / measured |
|---|---|---|
| Production `dist/` total size | `3,423.9 KB` (`1,327.59 kB` worker) | Pending physical Android device |
| 120-page synthetic PDF open (Node fake-worker) | `13.7 ms` (metadata open only) | Pending physical Android device |
| Cold app start | Not measurable on Node | Pending physical Android device |
| Time to first rendered PDF page (WebView) | Not measurable in jsdom | Pending physical Android device |
| Page-turn frame pacing (`curl` vs `slide`) | Not measurable in jsdom | Pending physical Android device |
| Peak RAM on large PDF (50–200 MB) | Cache capped: `5` entries / `32 MB` RGBA | Pending physical Android device |
| Battery drain (30 min continuous reading) | Not measurable on Node | Pending physical Android device |

## Phase 09 verification evidence
- Zero new npm dependencies added.
- Added adaptive low-RAM / low-battery tuning (`src/features/reader/rendering/resourceProfile.ts`) using permission-free hints (`navigator.deviceMemory`, `hardwareConcurrency`, Battery Status API when present):
  - **Balanced profile:** `3` max cached entries, `24 MB` RGBA ceiling (tightened from `5` / `32 MB`), DPR capped at `2`, idle-scheduled `requestIdleCallback` prefetch (1 neighbor, cancellable).
  - **Low-power profile** (`<=3 GB` RAM, `<=2` CPU cores, or `<=25%` discharging battery): `2` max cached entries, `12 MB` RGBA ceiling, DPR capped at `1.5`, background prefetch disabled.
- Removed persistent `will-change: transform, opacity` from idle `.br-page-turn` in `global.css` (applied only inside active slide/curl transition classes so idle reading holds no extra GPU compositor layer).
- Expanded synthetic PDF fixtures (`200-page` large, `corrupt`, `truncated`, and real Standard `/Encrypt` `password-protected` PDF rejecting with `password-required`).
- Added full end-to-end regression test `src/app/regressionFlow.test.tsx` (`Library import → Reader → page 3 → bookmark → app pause → reopen → progress & page restored`).
- Fixed React `act(...)` stderr warning in `SettingsPage.test.tsx` and removed redundant `initialBudgetRef` flagged by ESLint `react-hooks/refs` in `ReaderPage.tsx`.
- Created manual physical-device QA, peak RAM (`dumpsys meminfo`), battery & thermal checklist: `docs/QA_REGRESSION_CHECKLIST.md`.
- `npm run typecheck` (`tsc --noEmit`): `TC=0`.
- `npm run lint` (`eslint .`): `LI=0` (0 errors, 0 warnings).
- `npm test -- --testTimeout=15000` (`vitest run`): `Test Files 19 passed (19)`, `Tests 75 passed (75)`, `Duration 10.16s`, `TE=0`.
  - Measured benchmark (Node fake-worker metadata open): `200-page synthetic PDF (58,420 B) opened in 13.5 ms`.
- `npm run build` (`vite build`): `246 modules transformed`, `629ms`, `BU=0`.
- Physical Android device regression checklist (`docs/QA_REGRESSION_CHECKLIST.md`): **Ready, pending execution on real Android hardware**.

## Phase 10 verification evidence
- Generated Capacitor Android project (`npx cap add android`, `CAP_ADD_EXIT=0`, no local Android SDK/Studio installed).
- Audited versions: Gradle `8.14.3`, AGP `8.13.0`, Java `21`, `minSdk 24`, `compileSdk/targetSdk 36`. Aligned `versionName` from `"1.0"` to `"0.1.0"` (`versionCode 1`).
- Implemented audited native `BookDocumentPlugin.java` (`ACTION_OPEN_DOCUMENT` + `takePersistableUriPermission` + `verifyAccess` + `readHeaderBytes` clamped `<= 4096` + `releasePermission`), registered in `MainActivity.java`, wired via `src/platform/files/nativeBookDocument.ts`, `documentPicker.ts`, `libraryService.ts`, `ReaderPage.tsx` (`Capacitor.convertFileSrc` streaming), and `LibraryPage.tsx`. Removed unused `@capawesome/capacitor-file-picker` (`npm uninstall` -> `UNINSTALL_EXIT=0`).
- Hardened `AndroidManifest.xml` (`allowBackup="false"`, `usesCleartextTraffic="false"`, `windowSoftInputMode="adjustResize"`, zero broad storage permissions) and added `res/xml/network_security_config.xml` (cleartext blocked, system CAs only). Replaced default icon XML with warm-paper/terracotta book vector adaptive icon (`#FAF7F2` / `#8A4B2A`).
- Configured secret-free env-var release signing in `android/app/build.gradle` (`ANDROID_KEYSTORE_*` — falls back cleanly to unsigned verification build when secrets are absent).
- Finalized `.github/workflows/android-release.yml` (pinned Node `22`, Temurin JDK `21`, Android SDK `36`, `npm ci`, `typecheck`, `lint`, `test`, `build`, `npx cap sync android`, `bundleRelease` / `assembleDebug`, 14-day artifact upload, `if: always()` keystore cleanup).
- Validations: 5/5 Android XML files valid (`XML_EXIT=0`); workflow YAML valid (`YAML OK`); `npx cap sync android` (`CAP_SYNC_EXIT=0`, 2 official plugins: `@capacitor/app@8.1.3`, `@capacitor/preferences@8.0.2`); `typecheck` (`TC=0`), `lint` (`LI=0`), `test` (`20/20` files, `76/76` tests, `TE=0`), `build` (`BU=0`).
- Not yet executed: actual cloud Gradle compilation (`./gradlew bundleRelease`) and physical Android install/test (requires pushing to GitHub and triggering `android-release.yml`).

## Phase 11 verification evidence
- Prepared Play Store listing draft (`docs/PLAY_STORE_LISTING.md`): title `e-BookReader` (12/30 chars), short description (78/80 chars), accurate MVP full description (no unbuilt EPUB/highlights/search claims, no medical/eye-protection claims), `512×512` icon & `1024×500` feature graphic specs, and 6-shot screenshot plan.
- Drafted source-verified privacy policy (`docs/PRIVACY_POLICY_DRAFT.md`) with bracketed owner placeholders for developer name, support email, effective date, final `applicationId`, and public HTTPS URL.
- Created Data Safety evidence matrix & compliance audit (`docs/DATA_SAFETY_AND_COMPLIANCE.md`) traced directly to `package.json`, `capacitor.plugins.json` (2 official plugins: `@capacitor/app@8.1.3`, `@capacitor/preferences@8.0.2`), `BookDocumentPlugin.java`, and `AndroidManifest.xml`.
- Verified live official Google Play policies (2026-12-30):
  - **Target API level:** New apps & updates must target **Android 16 (API 36)** or higher (Aug 31, 2026 deadline; Nov 1, 2026 extension). Our `android/variables.gradle` already sets `compileSdkVersion = 36` / `targetSdkVersion = 36`.
  - **Closed testing (new personal accounts created Nov 13, 2023+):** minimum **12 continuously opted-in testers for 14 consecutive days** before Production access (org accounts exempt).
- All unresolved policy/owner questions explicitly listed (final `applicationId`, privacy policy URL, support email, Play account type, store PNG assets/screenshots, physical device tests including `INTERNET` permission check, upload keystore + GitHub Secrets, IARC rating).
- No code modified in Phase 11; docs only.

## Final pre-push security & quality gate (2026-12-30)
- `npm run typecheck`: `TC=0`.
- `npm run lint`: `LI=0` (0 errors, 0 warnings).
- `npm test -- --testTimeout=15000`: `20 passed (20)`, `76 passed (76)`, `TE=0`.
- `npm run build`: `244 modules transformed`, `652ms`, `BU=0`.
- Secrets / insecure-defaults / Android WebView security scan (`102` files across `src/`, `android/app/src/`, `.github/`, `docs/`, `workflow/`, root): **0 real findings** (only 2 prose matches referencing scan terms in `workflow/STATE.md:78`; zero keys, tokens, `.env`, keystores, `usesCleartextTraffic="true"`, `setAllowUniversalAccessFromFileURLs(true)`, `dangerouslySetInnerHTML`, `eval`, or weak hashes).
- `supply-chain-risk-auditor` final sweep (`30` direct + `351` transitive lockfile packages): `COLLECT_EXIT=0`, `RENDER_EXIT=0`. Direct deps: **0/30 known advisories**, **0/30 deprecated/yanked**, **0/30 archived**, **0/30 install-time scripts**, **0/25 dangerous CI workflows**. Transitive: same single unreachable upstream entry `domutils@3.2.2` (absent from `dist/assets/*.js`).
- User explicitly approved commit & push to `https://github.com/adwaithv964/BookReaderApp.git` (`main`).

## App icon update (2026-12-30)
- Generated custom editorial book-reader app icon via `image-generator` (warm walnut-terracotta hardcover open book, cream parchment layered pages, terracotta-copper swallowtail bookmark ribbon, matte espresso-to-walnut radial bg `#201610`, zero text).
- Exported via Pillow `12.3.0`: `assets/branding/icon-master-1024.png`, `assets/branding/play-store-icon-512.png` (`276,991 B`), `public/favicon.png` (`64×64`), `public/apple-touch-icon.png` (`180×180`), and all 5 Android densities (`mdpi`–`xxxhdpi`: `ic_launcher.png`, `ic_launcher_round.png`, `ic_launcher_foreground.png`).
- Updated `android/app/src/main/res/values/ic_launcher_background.xml` to `#201610` and linked favicons in `index.html`.

## Phase log
| Phase | Status | Evidence / notes |
|---|---|---|
| 00 | Completed | Audited OS, RAM, disk (10.71 GB free on C:), toolchain (Node v22.23.4, npm 10.9.9, pnpm 10.19.0, Java 21, no Android SDK/adb/gradle), Git (not initialized at audit time), and repo files (27 kit files, no app scaffold). Recorded baseline & risks in this file. |
| 01 | Completed | User confirmed `npm`, `e-BookReader`, `com.bookreader.app`. Scaffolded Ionic React 9.1.2 + React 19.3.1 + Vite 8.4.6 + TS 5.9.3 + Capacitor 8.7.2 (Node 22 compatible) + Vitest 5.1.2 + ESLint 10.17.0. Verified `npm install`, `typecheck`, `lint`, `test` (2/2), `build`, `cap config --json`, and `npm ci --dry-run` all exited `0`. `C:` free space: `9.91 GB`. |
| 02 | Completed | Added warm-paper design tokens (system/light/cream/sepia/dark + reduced-motion), global accessible CSS, `ErrorBoundary`, `StateView` (loading/empty/error/permission-denied), `ScreenContainer`, `BrandMark`, `ThemeProvider`, lazy routes (`/library`, `/reader`, `/reader/:bookId`, `/settings`, `/about`), distraction-free Reader overlay chrome, and primary nav hidden on Reader. Fixed `Suspense` placement under `IonRouterOutlet` + ESLint unused params. `typecheck`, `lint`, `test` (9/9), and `build` all exited `0`. Visual browser viewport pass still pending. |
| 03 | Completed | Added `@capawesome/capacitor-file-picker@8.1.1`, `dexie@4.4.7`, dev `fake-indexeddb@6.2.9`. Implemented SAF/web picker adapters, untrusted-input PDF validation (MIME/ext, first-1024-byte `%PDF-` header, title sanitization), duplicate detection, session-only web handle registry (no blobs in IndexedDB), Dexie repository, and full Library UI. Audited `FilePickerPlugin.java` (`ACTION_GET_CONTENT`, no persistable grant — marked `persisted: false` honestly). Fixed display-title `/` truncation bug. `typecheck`, `lint`, `test` (24/24), `build`, and 54-file secrets/insecure-defaults scan (`0` hits) passed. Supply-chain audit clean on 28/28 direct deps; 1 unreachable upstream transitive finding (`domutils@3.2.2`, absent from `dist/`). |
| 04 | Completed | Integrated `pdfjs-dist@6.5.438` (Apache-2.0, `legacy/build/` + local offline worker) behind `PdfDocumentAdapter` with `enableXfa: false`, `useWorkerFetch: false`, `disableAutoFetch: true`, DPR/scale caps, bounded LRU `PdfPageCache` (5 entries / 32 MB RGBA budget, canvas dimension zeroing), `±1` adjacent prefetch, render cancellation, cleanup/destroy, and `ReaderPage` password/corrupt/relink-required/pager states. `typecheck`, `lint`, `test` (38/38), and `build` all exited `0`. 120-page synthetic PDF metadata opened in `8.9 ms` (Node). Real browser/Android rasterization & memory profiling still pending. |
| 05 | Completed | Added renderer-independent `PageTurnController`, tap-zone/swipe/jump helpers, `PageTurnStage` (`none` / `slide` / simulated `curl` with shadow & edge sheen + `transform: none` at rest), live `prefers-reduced-motion` override, keyboard shortcuts, and in-reader jump-to-page + transition selector (zero new deps). Fixed `react-hooks/refs` and jump form `noValidate`. `typecheck`, `lint`, `test` (46/46), and `build` all exited `0`. Physical Android frame-pacing benchmark still pending. |
| 06 | Completed | Added `@capacitor/preferences@8.0.2`. Implemented versioned `ReaderSettings` with corruption recovery & brightness clamping (`[0.4, 1.0]`), PDF canvas tone/dark-invert filters, `pointer-events: none` dimming overlay, margins, best-effort orientation preference, persisted transition/reduced-motion controls, and Reset button. Verified page position preserved on resize and settings change. `typecheck`, `lint`, `test` (54/54), and `build` all exited `0`. |
| 07 | Completed | Upgraded Dexie schema v1 → v2 with tested migration, last-read progress restoration/persistence, sanitized page bookmarks with optional labels/jump/delete, local-only aggregate reading sessions (zero text/analytics), cascading book deletion, Library progress bars, and Settings clear-data controls (zero new deps). Explicitly deferred text selection/highlights/notes until PDF text layer is added. `typecheck`, `lint`, `test` (60/60), and `build` all exited `0`. |
| 08 | Completed | Added `@capacitor/app@8.1.3` lifecycle/back-button handling, background cache trim + session flush on `br:app-pause`, `Escape` closing Bookmarks panel, `.br-mode-btn` upgraded to `44px`, mathematical WCAG AA contrast test (`4/4` themes passed `>= 4.5:1`), offline `dist/` URL audit (`html_css_urls=0`, zero CDN/analytics endpoints), and recorded device-pending performance table. `typecheck`, `lint`, `test` (67/67), and `build` all exited `0`. |
| 09 | Completed | Added adaptive low-RAM/low-battery `resourceProfile.ts` (tightened balanced `3` / `24 MB` + low-power `2` / `12 MB`, DPR `1.5`, prefetch off), idle-scheduled prefetch (`requestIdleCallback`), removed idle `will-change` GPU layer, expanded synthetic PDF fixtures (`200-page`, `corrupt`, `truncated`, `/Encrypt`), added E2E `regressionFlow.test.tsx`, fixed `act(...)` warning, and wrote `docs/QA_REGRESSION_CHECKLIST.md`. `typecheck`, `lint`, `test` (75/75), and `build` all exited `0`. |
| 10 | Completed | Generated `android/` (Gradle `8.14.3`, AGP `8.13.0`, Java `21`, `minSdk 24`, `compileSdk/targetSdk 36`, `versionName 0.1.0`), added audited native `BookDocumentPlugin.java` (`ACTION_OPEN_DOCUMENT` + `takePersistableUriPermission` + streaming via `Capacitor.convertFileSrc`), removed unused `@capawesome/capacitor-file-picker`, hardened manifest + `network_security_config.xml`, added book vector adaptive icon, env-var signing config, and finalized `.github/workflows/android-release.yml`. XML/YAML/`cap sync`/`typecheck`/`lint`/`test` (76/76)/`build` all passed. Cloud Gradle build & real-device test pending GitHub push. |
| 11 | Completed | Created `docs/PLAY_STORE_LISTING.md` (12/30 title, 78/80 short desc, asset specs, 6-shot plan), `docs/PRIVACY_POLICY_DRAFT.md`, and `docs/DATA_SAFETY_AND_COMPLIANCE.md` verified against live 2026 Google Play rules (**API 36** compliant; **12 testers / 14 days** closed testing noted for personal accounts). Listed all unresolved owner/policy actions explicitly. |
| 12 | Not started | |
| 04 | Not started | |
| 05 | Not started | |
| 06 | Not started | |
| 07 | Not started | |
| 08 | Not started | |
| 09 | Not started | |
| 10 | Not started | |
| 11 | Not started | |
| 12 | Not started | |

Only mark a phase complete after its acceptance criteria and relevant tests are verified.
