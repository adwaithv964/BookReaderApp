# Cloud Android Build — GitHub Actions

## Goal
Keep Android Studio and Android SDK off the laptop. Use GitHub Actions to install Android build dependencies in a temporary cloud runner and produce an AAB.

## Prerequisites
- Project builds successfully as a web app.
- Capacitor Android platform is configured and committed.
- `android/` project is generated and tracked, or a reproducible workflow generates it.
- GitHub repository exists.
- Signing keystore is created and backed up securely by the owner.
- Keystore and passwords are stored as GitHub Actions encrypted secrets.

## Workflow outline
1. Checkout repository.
2. Set up Node.js and the selected package manager.
3. Install dependencies from lockfile.
4. Run typecheck, lint and tests.
5. Run production web build.
6. Run `npx cap sync android`.
7. Set up Java version required by the generated Gradle project.
8. Decode signing keystore from encrypted secret into a temporary runner path.
9. Build release AAB with Gradle.
10. Upload AAB as a workflow artifact.
11. Delete temporary signing material at job end.

Do not hardcode Java/Gradle/Android SDK versions until the generated Capacitor project is inspected. Pin compatible versions after Phase 10.

## Secrets
Suggested secret names (actual names may vary):
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Never put secret values in this repository, prompts, logs or screenshots.

The workflow file in `.github/workflows/android-release.yml` is an intentionally incomplete template. Antigravity must adapt it to the actual generated Gradle project and verified toolchain before enabling release builds.
