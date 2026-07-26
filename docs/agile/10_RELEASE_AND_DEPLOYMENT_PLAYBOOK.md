# Release & Deployment Playbook

## 1. Automated Build Commands
The build process compiles JS assets into offline Hermes bundles and packages the standalone Android APK.

### Step 1: React Native JS Hermes Offline Bundle
```bash
npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output android/app/src/main/assets/index.android.bundle --assets-dest android/app/src/main/res
```

### Step 2: Gradle Debug APK Compilation & Streamed ADB Installation
```bash
cd android; .\gradlew assembleDebug; adb install -r app\build\outputs\apk\debug\app-debug.apk
```

## 2. Pre-Release Validation Checklist
- [x] `index.android.bundle` generated without Metro bundler dependency.
- [x] Hermes JavaScript engine enabled (`isHermesEnabled = true`).
- [x] All 6 core Android permissions declared in `AndroidManifest.xml`.
- [x] Unit test suite clean (`npx jest`).
- [x] Empirical logcat verification confirmed Home redirection and 30-min live push notification countdown.
