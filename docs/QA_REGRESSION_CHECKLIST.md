# Manual Physical-Device QA, RAM & Battery Regression Checklist

Use this checklist on at least one **mid-range or low-RAM physical Android device** (and one newer device if available) before Google Play release. Record device model, Android version, WebView version, app `versionName`/`versionCode`, and actual measured values in `workflow/STATE.md`.

## 1. Document Import & File Access
- [ ] Fresh install opens cleanly into empty Library with no account prompt or network required.
- [ ] Import a small text PDF (`< 2 MB`) through the Android system document picker.
- [ ] Cancel the picker — returns cleanly with no error banner.
- [ ] Re-import the same PDF — duplicate notice appears; no duplicate Library entry created.
- [ ] Attempt to pick a non-PDF file or a renamed `.exe`/`.html` with `.pdf` extension — rejected cleanly.
- [ ] Rename display title (including `/` or punctuation) — updates Library card only; original file unchanged.
- [ ] Remove entry from Library — removes entry, bookmarks, and sessions; original PDF still exists on device storage.
- [ ] Force-stop and reopen the app — record whether the `content://` URI stays readable or shows `Relink needed` (remember `@capawesome/capacitor-file-picker@8.1.1` uses `ACTION_GET_CONTENT` without `takePersistableUriPermission`; Phase 10 must verify/bridge if restart persistence is required).

## 2. PDF Rendering & Error Resilience
- [ ] Normal multi-page PDF renders crisp, legible text at portrait and landscape widths.
- [ ] Large PDF (`50–200 MB`, `300+` pages) opens lazily without ANR, crash, or blank screen.
- [ ] Scanned / image-only PDF renders clearly and stays responsive on page turns.
- [ ] Corrupt / truncated PDF shows clear error state with Back to library recovery.
- [ ] Password-protected PDF prompts for password; wrong password shows inline error; right password unlocks without saving password.
- [ ] Turn on **Airplane Mode** — confirm Library, Settings, bookmarks, and cached/accessible local PDFs work fully offline.

## 3. Page Navigation & Transitions
- [ ] Rapid Prev/Next button taps and rapid horizontal swipes do not skip or duplicate pages.
- [ ] Left/center/right tap zones (`25% / 50% / 25%`) trigger previous / toggle controls / next reliably.
- [ ] Vertical scroll or slight wobble does not trigger accidental page turn.
- [ ] Jump-to-page validates `0`, negative, non-numeric, and `> pageCount` inline without crashing.
- [ ] Compare `None`, `Slide`, and `Curl` modes on target hardware; verify text is sharp once the animation finishes.
- [ ] Enable OS **Remove animations / Reduce motion** — verify `effectiveMode` forces instant swap (`none`).

## 4. Appearance, Comfort & Persistence
- [ ] Switch `System`, `Light`, `Cream`, `Sepia`, `Dark` — verify contrast and readability across all screens.
- [ ] Test PDF page tone (`Original`, `Soft paper`, `Sepia tint`, `Dark invert`) on both text and photo/chart PDFs.
- [ ] Drag app-level brightness slider to `40%` — overlay dims without blocking taps or turning unreadable.
- [ ] Change theme, margin, and rotate portrait ↔ landscape — active page position does not reset.
- [ ] Kill and reopen app — verify Settings persist via Capacitor Preferences.
- [ ] Open a book, jump to page 10, add a labeled bookmark, background the app, kill/reopen — verify progress and bookmark survive.
- [ ] Confirm **Clear data** in Settings removes bookmarks/sessions while keeping Library books.

## 5. Long-Session Peak RAM, Battery & Thermal Checks (30–60 min)
Attach device via USB debugging (`adb`) or Chrome DevTools (`chrome://inspect`):
- [ ] **Cold start:** measure launch-to-Library interactive time (`adb shell am start -W <appId>/.MainActivity`).
- [ ] **First page latency:** record time from tapping Open to first rendered PDF page (small vs large PDF).
- [ ] **Peak RAM / PSS:** capture `adb shell dumpsys meminfo <appId>` at:
  - Library idle
  - Large PDF page 1
  - After 50 rapid page turns
  - After 30 minutes continuous reading
  - After backgrounding for 2 minutes (confirm `br:app-pause` trimmed off-screen cached canvases!)
- [ ] **Low-RAM / Low-battery profile:** verify on a `<= 3 GB` RAM device or `<= 25%` discharging battery that rendering stays smooth with reduced DPR/cache and no background prefetch drain.
- [ ] **Battery drain & thermals:** read continuously for 30 minutes at moderate brightness in Airplane Mode; record `% battery` drop and note if the device warms noticeably during `Curl` vs `Slide` vs `None`.
- [ ] **Jank / GPU layers:** check Chrome DevTools Performance / Rendering tab — confirm no continuous animation or idle repaint while sitting still on a page.

## 6. Accessibility & Android Platform Behaviour
- [ ] Turn on **TalkBack** — confirm buttons, nav links, bookmark toggle, brightness slider, and page status announce clear labels.
- [ ] Increase system **Font size** to Largest — confirm Library, Settings, About, and Reader controls remain usable with no clipping.
- [ ] Confirm interactive targets feel comfortably tappable (`>= 44–48dp`).
- [ ] Press Android hardware **Back** button on Reader → Library, Settings → Library, About → Library, Library → exits app cleanly.
- [ ] Upgrade-install over previous build version — confirm Library, progress, bookmarks, and settings survive Dexie/Preferences upgrades.

## Result Sign-Off
| Field | Value |
|---|---|
| Device model / RAM | |
| Android & WebView version | |
| App versionName / versionCode | |
| Cold start (ms) | |
| First page latency — large PDF (ms) | |
| Peak RAM PSS (MB) | |
| 30-min battery drain (%) | |
| Critical / blocker bugs | |
| Tester / date | |
