# Google Play Store Listing Draft — e-BookReader

> **Accuracy notice:** Every claim below matches implemented MVP features (Phases 01–10). Do **not** mention EPUB, highlights, text notes, in-PDF search, cloud sync, or medical/eye-protection guarantees unless those features are built and verified.

## 1. Core Metadata
| Field | Limit | Draft | Length check |
|---|---|---|---|
| **App name (Title)** | 30 chars | `e-BookReader` | 12 chars |
| **Short description** | 80 chars | `Calm, offline-first PDF book reader with warm themes, bookmarks, and progress.` | 78 chars |
| **Category** | — | `Books & Reference` | — |
| **Contains ads** | — | `No` (no ad SDKs present; no ads inside reading surface) | — |
| **In-app purchases** | — | `No` | — |
| **Default language** | — | `English (en-US)` (optional Malayalam listing later) | — |
| **Support email** | Required | `[OWNER_ACTION: add public support email]` | — |
| **Privacy policy URL** | Required | `[OWNER_ACTION: host docs/PRIVACY_POLICY_DRAFT.md publicly]` | — |

## 2. Full Description (Draft)
Read your own PDF books in a calm, distraction-free reading environment built for offline use on Android.

**Key features**
- **Offline-first & private:** No account required. Your PDFs stay on your device and are never uploaded to a server.
- **Safe local import:** Add PDFs directly through the Android system document picker without broad storage permissions. Your original files are never moved, overwritten, or deleted when you rename or remove library entries.
- **Smooth, flexible navigation:** Turn pages with swipe gestures, left/center/right tap zones, Previous/Next buttons, or jump directly to any page number. Choose between instant swap, slide, or simulated page-curl transitions, with automatic reduced-motion support.
- **Reading comfort preferences:** Switch between System, Light, Cream, Sepia, and Dark app themes. Adjust PDF page tone (Original, Soft paper, Sepia tint, or Dark invert), margins, orientation preference, and an app-level dimming overlay without altering system brightness settings.
  *(Themes and warm tints are personal visual comfort preferences, not medical or eye-protection guarantees.)*
- **Bookmarks & saved progress:** Resume where you left off automatically and save page bookmarks with optional labels.
- **Designed for longer reading sessions:** Lazy page rendering, bounded memory caching, idle-scheduled prefetching, and automatic low-power tuning help keep memory and background work conservative.
- **Accessible by design:** High-contrast themes checked against WCAG AA, clear touch targets, keyboard/TalkBack labels, and reduced-motion respect.

**Current MVP notes**
- Supports user-owned **PDF** documents (including password-protected PDFs; passwords are used in memory only and never saved).
- Text selection, highlights, inline notes, search within PDF, and EPUB support are not included in this version.

## 3. Store Graphics & Asset Requirements
| Asset | Play Store Spec | Current Status |
|---|---|---|
| **App icon** | `512 × 512 px`, 32-bit PNG (alpha allowed), max `1024 KB`, no rounded-corner masking baked in | **Ready:** [play-store-icon-512.png](file:///c:/Projects/PDF-E-BookReader/assets/branding/play-store-icon-512.png) (`512 × 512 PNG`, ~270 KB), master `assets/branding/icon-master-1024.png`, all Android `mipmap-*/ic_launcher*.png` (`mdpi`–`xxxhdpi`), adaptive bg `#201610`, and web `public/favicon.png` / `apple-touch-icon.png`. *(Splash screen PNGs still default Capacitor placeholders — optional polish.)* |
| **Feature graphic** | `1024 × 500 px`, PNG or JPEG (no alpha), max `15 MB` | **Owner action:** create calm warm-paper banner with app title & book mark; avoid small text near edges. |
| **Phone screenshots** | 2–8 screenshots (`16:9` or `9:16`), min side `320 px`, max `3840 px`, PNG/JPEG | **Owner action:** capture from the real Android Debug APK / Release build using royalty-free / public-domain or self-created sample PDFs (never copyrighted books!). |
| **7" / 10" Tablet screenshots** | Optional (recommended if supporting tablets) | Capture landscape & portrait Reader views if targeting tablets. |

## 4. Recommended Screenshot Plan (6 Shots)
1. **Library shelf (Warm Light theme):** 2–3 public-domain / self-authored sample PDFs showing progress bars and `Ready (saved)` status.
2. **Distraction-free Reader (Cream / Paper):** Open sample PDF page with controls hidden to showcase clean book-like layout.
3. **Reader controls & page-turn modes:** Top/bottom overlay visible showing page indicator, jump-to-page, bookmark toggle, and `None / Slide / Curl` selector.
4. **Bookmarks panel:** Labeled bookmarks list with quick jump.
5. **Dark theme & Dark invert:** Same sample PDF in Dark mode + dimming overlay preview.
6. **Settings & Privacy summary:** Comfort controls + clear offline-first statement.

## 5. Content Rating, Target Audience & Store Declarations (Pre-Flight Notes)
- **Content Rating (IARC questionnaire):** Utility/Reference/Document reader with no user-generated public feeds, no violence, no gambling, no location sharing, no ads, and no purchases. *(Owner must complete the official questionnaire honestly in Play Console.)*
- **Target audience:** Recommend `13+` / general adult audience unless specifically designing for and complying with Google Play Families Policy. *(Owner confirms.)*
- **Ads declaration:** `No, my app does not contain ads`.
- **Government / Financial / Health / News app declarations:** `No` to all (does not provide medical or eye-health guarantees).
