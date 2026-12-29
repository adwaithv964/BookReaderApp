# Privacy Policy Draft — e-BookReader

> **Important:** This draft is based strictly on the app's implemented source code as of Phase 11 (`v0.1.0`) and is **not legal advice**. Replace every `[BRACKETED PLACEHOLDER]`, review carefully, and host this policy at a publicly accessible HTTPS URL before submitting to Google Play.

**Effective date:** `[EFFECTIVE_DATE]`  
**App name:** e-BookReader (`[FINAL_APPLICATION_ID]`, currently placeholder `com.bookreader.app`)  
**Developer:** `[DEVELOPER_OR_ORGANIZATION_NAME]`  
**Contact:** `[SUPPORT_EMAIL]`

## 1. Overview
e-BookReader is an offline-first Android PDF reading application. You can import and read your own PDF documents without creating an account, signing in, or uploading files to any server.

## 2. Information Stayed on Your Device
All data created or used by the app is stored **locally on your device**:
- **Imported PDF references & metadata:** When you select a PDF using Android's system document picker (Storage Access Framework), the app stores only a document URI reference, display title (which you may rename), original filename, MIME type, file size, page count, and added/last-opened timestamps in local IndexedDB storage. **The app does not copy full PDF files into app-private storage or upload them anywhere.**
- **Reading progress & bookmarks:** Your last-read page number and any page bookmarks (including optional labels you enter) are stored locally on your device.
- **Local reading session counts:** While a book is open, the app stores only the book reference ID, session start/end timestamps, and the count of distinct pages visited. It does **not** record document text, page contents, or reading notes.
- **Appearance & comfort preferences:** Theme, PDF page tone, app-level brightness setting, margins, orientation preference, transition mode, and reduced-motion preference are stored locally using device preferences (`SharedPreferences` on Android / local storage on web).
- **PDF passwords:** If you open a password-protected PDF, the password is used strictly in memory to unlock the document for that session. **Passwords are never stored, logged, or transmitted.**

## 3. Data We Collect or Share
**We do not collect, transmit, sell, or share personal data or document contents.**
- No user accounts or authentication servers.
- No advertisements or advertising SDKs.
- No analytics, behavioral tracking, or remote crash-reporting SDKs.
- No cloud backup (`android:allowBackup="false"` is set on Android).
- No outbound network requests are made by the application logic. *(See Section 6 regarding the `INTERNET` permission status.)*

## 4. Original Documents & File Integrity
- Original PDF files you import are **never modified, moved, or deleted** by the app.
- Removing a book from your library removes only the app's local metadata, bookmarks, reading session records, and releases the app's persistable URI read grant on Android.

## 5. Data Retention & Deletion
All app data remains on your device until you remove it:
- **Delete bookmarks and reading sessions:** Open **Settings → Local reading data & privacy → Clear data**.
- **Remove a single book and its bookmarks/sessions:** Tap **Remove** on that book in the **Library**.
- **Reset appearance settings:** Open **Settings → Reset appearance defaults**.
- **Delete all app data:** Uninstall e-BookReader or clear the app's storage in Android system settings.

## 6. Device Permissions
- **Android Storage Access Framework (`ACTION_OPEN_DOCUMENT`):** Grants read-only access solely to the specific PDF files you explicitly choose. No broad storage permissions (`READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `MANAGE_EXTERNAL_STORAGE`) are requested.
- **`android.permission.INTERNET`:** Currently retained in the Android manifest solely for conservative WebView/plugin compatibility pending final real-device offline verification. The app does not connect to remote servers, serve ads, or upload user data. *(Update this line if removed after device testing.)*

## 7. Children's Privacy
e-BookReader does not knowingly collect personal information from anyone, including children, because it operates offline without accounts or remote data collection.

## 8. Visual Comfort Notice
Light, cream, sepia, and dark themes, page tones, and dimming overlays are visual comfort preferences only. They are not medical features and do not guarantee eye protection.

## 9. Changes to This Policy & Contact
If future versions introduce optional features such as cloud sync, accounts, or analytics, this privacy policy and the Google Play Data Safety section will be updated before release. For privacy questions, contact `[SUPPORT_EMAIL]`.
