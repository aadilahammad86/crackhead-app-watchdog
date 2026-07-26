# Sprint Planning & Agile Roadmap

## Sprint 1: Native Foundation & Accessibility Core (Completed)
- Built isolated native Kotlin enforcement package (`WatchdogAccessibilityService`, `EnforcementForegroundService`).
- Configured Android Manifest permissions (`POST_NOTIFICATIONS`, `QUERY_ALL_PACKAGES`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`).
- Validated real-time package focus transitions via logcat.

## Sprint 2: Pure TypeScript Rule Engine & Unit Testing (Completed)
- Implemented pure TypeScript evaluation logic (`evaluator.ts`, `state-machine.ts`).
- Created Fast-Check property-based test suite (12/12 passing tests).
- Verified continuous session limit tracking and debounce logic.

## Sprint 3: UI Integration & Watchlist Picker (Completed)
- Implemented React Native screens (`PermissionRequestScreen`, `WatchlistScreen`, `RuleBuilderScreen`, `DashboardScreen`).
- Added native launcher intent package scanner (`getInstalledApps()`) for multi-select installed app selection.
- Resolved permission card statuses (Battery Optimization Exclusion & Push Notifications).

## Sprint 4: Hardened Enforcement & Cooldown Notifications (Completed)
- Implemented exact timestamp subtraction ticker in native Kotlin.
- Replaced overlay pop-ups with live-ticking push notification countdowns (`The app is blocked temporarily`).
- Preserved native 30-minute persistent cooldown locks against JS sync resets.
- Empirical device validation confirmed 60s breach and instant home redirection during cooldown.

## Definition of Done (DoD)
1. Pure TypeScript logic passes 100% unit tests (`npx jest`).
2. Native Kotlin code compiles cleanly (`gradlew assembleDebug`).
3. Empirical runtime logcat trace verifies Home redirection within ±200ms.
4. No root, system-signed APK, or Device Owner MDM claims required.
