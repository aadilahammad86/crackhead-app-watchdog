# Project Crackhead — Summary Report

Project Crackhead is an offline-first, native Android app usage watchdog and enforcement engine built autonomously end-to-end.

## Features & Implementation Overview

### 1. Project Scaffolding & Setup
- React Native bare workflow with TypeScript (`tsconfig.json`, `babel.config.js`, `metro.config.js`, `jest.config.js`).
- Complete Android Gradle build environment (`android/build.gradle`, `android/app/build.gradle`, `AndroidManifest.xml`).

### 2. Native Enforcement Bridge (`/android/app/src/main/java/com/crackhead/enforcement/`)
- **`WatchdogAccessibilityService.kt`**: Subscribes to `TYPE_WINDOW_STATE_CHANGED` events to detect foreground packages in real time and triggers `GLOBAL_ACTION_HOME` + native overlay on rule breach.
- **`BlockOverlayWindow.kt`**: Native `WindowManager` layout (`TYPE_APPLICATION_OVERLAY`) rendered directly with native Android views (no JS bridge dependence).
- **`EnforcementForegroundService.kt`**: Persistent foreground service with low-priority notification channel and dead-man's switch heartbeat.
- **`WatchdogDeviceAdminReceiver.kt`**: Device Admin policy provider for 1-tap uninstall protection.
- **`BootReceiver.kt`**: Receiver for `BOOT_COMPLETED` auto-reboot monitoring restart.
- **`EnforcementModule.kt` & `EnforcementPackage.kt`**: Typed React Native module surface exposing native methods and event emitters.

### 3. Pure TypeScript Rule Engine (`/src/rule-engine/`)
- Pure framework-free logic module (`evaluator.ts`, `state-machine.ts`, `types.ts`).
- Supports AND / OR trigger logic across multiple watched packages.
- Continuous session limits with 4s debounce and rolling daily time limits.
- Monk Mode lock bounds (prevents rule modification/deletion while active).
- Fail-Closed protection (restricts access when system integrity or watchdog health drops).
- Property-based testing via `fast-check` in `__tests__/evaluator.test.ts`.

### 4. Local Database Layer (`/src/db/`)
- Drizzle ORM over SQLite on-device database (`schema.ts`, `client.ts`, `repository.ts`).
- Tables: `watched_apps`, `rules`, `usage_sessions`, `block_events`, `app_settings`.

### 5. Application UI & Screens (`/src/screens/`, `/src/components/`, `App.tsx`)
- **OnboardingScreen**: Transparent disclosure of enforcement mechanisms and honest bypass limits.
- **PermissionRequestScreen**: Guided UI for Accessibility, Usage Stats, Overlay, Device Admin, and Battery Exclusion.
- **DashboardScreen**: Real-time status cards, Monk Mode countdown, Fail-Closed toggle, system metrics.
- **WatchlistScreen**: Target app package management with Monk Mode protection checks.
- **RuleBuilderScreen**: Interactive AND/OR rule creator for continuous/daily thresholds and cooldowns.
- **HistoryScreen**: Block event logs, timestamps, and integrity audit notes.
- **SettingsScreen**: Heartbeat, safety override, permission re-checks.
- **MonkModeConfirmModal**: Irreversible Monk Mode activation modal.

### 6. Documentation & Test Results
- **`DECISIONS.md`**: Detailed log of engineering choices made during autonomous execution.
- **`SUMMARY.md`**: Complete system summary.
- **Test Suite**: 12/12 unit and property-based tests passed (`jest` + `fast-check`).
- **Type Checking**: Clean zero-error TypeScript validation (`tsc --noEmit`).

