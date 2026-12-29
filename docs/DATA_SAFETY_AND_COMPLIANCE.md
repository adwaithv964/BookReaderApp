# Data Safety Evidence Matrix & Play Compliance — e-BookReader

> **Verification rule:** Every row below is traced directly to the repository source as of Phase 11 (`v0.1.0`). Do **not** guess Play Console answers if dependencies change later — re-audit before every release.

## 1. Runtime SDK & Plugin Inventory (Verified from Source)
| Package / Component | Version | Purpose | Network / Data Collection |
|---|---|---|---|
| `@capacitor/core` / `@capacitor/android` | `8.7.2` | Native Android WebView shell (`https://localhost`) | Local asset server only; no analytics/ads |
| `@capacitor/app` | `8.1.3` | Hardware back button & pause/resume lifecycle | Local OS events only |
| `@capacitor/preferences` | `8.0.2` | Small appearance settings (`SharedPreferences`) | Local device only |
| `BookDocumentPlugin.java` (custom) | local | Android SAF `ACTION_OPEN_DOCUMENT` + persistable URI read + header slice | Local user-selected PDFs only; no upload |
| `pdfjs-dist` (`legacy/build/`) | `6.5.438` | Offline PDF rendering (`enableXfa: false`, `useWorkerFetch: false`, `disableAutoFetch: true`) | Local worker bundled in `dist/`; zero CDN fetches |
| `dexie` | `4.4.7` | Local IndexedDB wrapper (books, bookmarks, aggregate sessions) | Local device only |
| `@ionic/react` / `react` / `react-router` | `9.1.2` / `19.3.1` / `7.18.8` | UI components & routing | Local UI only |
| Ads / Analytics / Crashlytics / Auth SDKs | **None** | Not installed | None |

*(Unused `@capawesome/capacitor-file-picker` was uninstalled in Phase 10.)*

## 2. Google Play Data Safety Evidence Matrix
| Play Console Question | Draft Answer | Source Evidence | Confidence / Owner Action |
|---|---|---|---|
| **Does your app collect or share any of the required user data types?** | **No** | Offline bundle audit (`html_css_urls=0`, zero analytics/ad/cloud SDKs); `network_security_config.xml` blocks cleartext; `allowBackup="false"`. | Verified from source. Re-verify if any network/crash SDK is ever added. |
| **Is all data collected encrypted in transit?** | N/A (no data collected) | No outbound data transmission exists. | Verified from source. |
| **Can users request data deletion?** | N/A (no server data); in-app local deletion exists | `Settings → Clear data`, `Library → Remove`, or Android uninstall/clear storage. | Verified from source. |
| **Files and docs** | Processed **ephemerally/locally on device only** (not collected/transmitted) | `BookDocumentPlugin.java` reads only user-selected SAF URIs; `ReaderPage.tsx` renders locally via `pdfjs-dist`. | Verified from source. |
| **App activity / Reading history** | Stored **on-device only** (not collected/transmitted) | `ReadingSessionRecord` holds `bookId`, timestamps, and integer `pagesVisited` in local IndexedDB only. | Verified from source. |
| **Personal info / Location / Financial / Contacts / Device IDs** | **Not collected / Not accessed** | Zero permissions or SDKs requesting these exist in `AndroidManifest.xml` or `package.json`. | Verified from source. |

## 3. Android Permissions & Manifest Review (`AndroidManifest.xml`)
| Item | Status | Notes |
|---|---|---|
| `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE` / `MANAGE_EXTERNAL_STORAGE` | **Not requested** | Compliant; uses Android SAF `ACTION_OPEN_DOCUMENT`. |
| `android.permission.INTERNET` | **Declared (review pending)** | Retained conservatively for WebView/plugin compatibility. **Test removing it on a physical Android device**; if `https://localhost` + `Capacitor.convertFileSrc()` works cleanly without it, remove it before Play submission so zero network permission is requested! |
| `android:allowBackup` | **`false`** | Prevents cloud backup of local reading state / device-specific URIs. |
| `android:usesCleartextTraffic` | **`false`** | Blocks plain HTTP; reinforced by `network_security_config.xml` (system CAs only). |
| Exported components | `MainActivity` (`true`, launcher only); `FileProvider` (`false`) | Least-privilege configuration. |
| `windowSoftInputMode` | `adjustResize` | Prevents keyboard from covering jump/rename/bookmark inputs. |

## 4. Official Google Play Policy Check (Verified 2026-12-30)
- **Target API level requirement:**
  - Source: Google Play target API requirements (`developer.android.com/google/play/requirements/target-sdk`).
  - Starting **August 31, 2026**, all **new apps and app updates** must target **Android 16 (API level 36) or higher** *(extension deadline option: November 1, 2026)*. Existing unupdated apps must target API 35+ to remain discoverable on newer Android versions.
  - **Our project:** `android/variables.gradle` sets `compileSdkVersion = 36` and `targetSdkVersion = 36` (**COMPLIANT**).
- **Personal developer account closed testing requirement:**
  - Source: Google Play Console Help (`support.google.com/googleplay/android-developer`).
  - Personal accounts created on or after **November 13, 2023** must run a **closed test with at least 12 continuously opted-in testers for 14 consecutive days** before applying for Production access. *(Organization accounts are exempt. Recruit 15–20 testers to absorb dropouts.)*
  - Re-check Play Console dashboard directly at submission time for any newer rules.

## 5. Unresolved Questions & Owner Actions Before Play Upload
1. **Final unique `applicationId`:** Replace placeholder `com.bookreader.app` if desired *before* the very first Play upload (cannot be changed after publishing).
2. **Developer identity & contact:** Supply legal developer/org name, public support email, and public HTTPS Privacy Policy URL.
3. **Play Console account type:** Confirm whether registering a **Personal** account (subject to the 12-tester / 14-day closed test) or an **Organization** account.
4. **Store graphic assets:** Export `512 × 512 PNG` icon, regenerate legacy `mipmap-*/ic_launcher*.png` + splash screens, create `1024 × 500` feature graphic, and capture real-device phone screenshots using non-copyrighted/sample PDFs.
5. **Physical Android device tests:** Push to GitHub, run `debug-apk` workflow, install on a real Android phone, execute `docs/QA_REGRESSION_CHECKLIST.md`, and verify:
   - `BookDocumentPlugin.java` compiles cleanly in Gradle and persists `content://` URIs after force-stop/reboot.
   - Peak RAM & battery drain on large (`50–200 MB`) PDFs (and decide whether to upgrade Android loading from `response.arrayBuffer()` to streaming URL `getDocument({ url })`).
   - Whether `android.permission.INTERNET` can be safely removed.
6. **Upload keystore & GitHub Secrets:** Generate `upload-keystore.jks` outside the repo, back it up securely, add the 4 `ANDROID_*` encrypted secrets in GitHub, and build a **signed AAB**.
7. **Target audience & content rating:** Complete IARC questionnaire and age-group selection (`13+` recommended) inside Play Console.
8. **Upstream transitive dependency watch:** Monitor `@stencil/react-output-target` (via `@ionic/react@9.1.2`) for an upgrade moving off `domutils@3.2.2` (currently verified absent from `dist/`).
