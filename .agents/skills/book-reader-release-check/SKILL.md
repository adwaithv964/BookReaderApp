---
name: book-reader-release-check
description: Run a pre-release audit for Android and Google Play without uploading, signing, publishing or changing external accounts.
---

# BookReader Release Check

Read `docs/PLAY_STORE_RELEASE.md`. Inspect project and report:
- appId/package name consistency
- versionName/versionCode
- target SDK and compatibility with current Play requirements
- Capacitor and Android Gradle compatibility
- release build reproducibility
- signing configuration (presence only; never print secret values)
- permissions and exported components
- privacy policy and Data Safety readiness
- store listing asset readiness
- test results and known blockers

Run safe local checks only. Do not upload to Play Console, publish, create a release, or expose signing secrets. Clearly separate verified items from items needing owner action.
