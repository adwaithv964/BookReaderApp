# Google Play Store Release Guide

This is a release checklist, not a guarantee of Play approval. Re-check current Play Console policies and target API deadlines immediately before submission.

## A. Developer account
1. Create/sign in to Google Play Console.
2. Choose Personal or Organization account correctly.
3. Complete identity and developer verification.
4. Pay the current registration fee shown by Google.
5. Complete any testing requirements shown for the account type.

## B. App identity
- Final app name.
- Unique application ID / package name (for example, `com.yourbrand.bookreader`; choose once before first production release).
- App icon and feature graphic.
- Version name and monotonically increasing version code.
- Signing key strategy and secure backup.
- Support email and public privacy-policy URL.

## C. Build
1. Run production web build.
2. Sync/copy web assets into Capacitor Android project.
3. Build a signed Android App Bundle (`.aab`) in GitHub Actions or a trusted build environment.
4. Store signing keystore and passwords only as encrypted CI secrets.
5. Never commit keystore files or passwords.
6. Verify artifact exists and inspect package ID, version code, target SDK and permissions.
7. Install and test the release build on a physical Android device.

## D. Testing
- Internal testing first.
- Closed testing if required by Play Console.
- Test import, file reopening, offline mode, large PDF, corrupt PDF, password-protected PDF, page navigation, app restart and Android back navigation.
- Test fresh install and upgrade from previous version.
- Verify accessibility and reduced motion.
- Verify no sensitive file content is sent to analytics.

## E. Store listing
Prepare:
- App title and short description.
- Full description with accurate feature claims.
- App icon.
- Phone screenshots and tablet screenshots if supported.
- Feature graphic if required.
- Category and contact details.
- Content rating questionnaire.
- Ads declaration.
- Target audience and any child-directed declarations.
- Data Safety form based on actual SDKs and data flows.
- Privacy policy explaining local file handling, permissions, data collection, retention and deletion.

## F. Policy and compliance
- Complete Play App Content declarations.
- Declare permissions accurately.
- Avoid claiming guaranteed eye protection.
- Do not distribute copyrighted books without rights.
- If subscriptions or digital purchases are introduced, review current Google Play Billing requirements and applicable regional rules.
- Review current target API requirement in Play Console and official Android documentation before every release.

## G. Release
1. Upload AAB to internal testing.
2. Resolve all pre-launch report findings.
3. Complete required closed testing.
4. Prepare production release notes.
5. Submit for review.
6. Monitor review status and staged rollout.
7. Monitor Android vitals, crashes and user feedback.
8. Keep a rollback/hotfix plan.

## Official references
- Google Play Console Help: https://support.google.com/googleplay/android-developer/
- Android app publishing: https://developer.android.com/studio/publish
- Capacitor Android docs: https://capacitorjs.com/docs/android
- GitHub Actions docs: https://docs.github.com/actions
- Play target API requirements: https://developer.android.com/google/play/requirements/target-sdk
