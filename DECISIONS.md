# Architectural & Engineering Decisions — Project Crackhead

This document logs all engineering decisions made autonomously during the end-to-end build of Project Crackhead.

---

## 1. Native Bridge Architecture & Window Overlay
- **Decision**: Rendered the block overlay in `WatchdogAccessibilityService` using standard Android native `WindowManager` (`TYPE_APPLICATION_OVERLAY`) with plain native views (`LinearLayout`, `TextView`, `Button`), rather than a React Native view tree.
- **Rationale**: Per context.md §3, an overlay rendered via React Native JS engine will fail if the JS bridge is busy, unresponsive, or uninitialized after phone boot. A plain native View guarantees reliable execution and instant display.

## 2. Shared SQLite Direct Storage vs. Inter-Process Communication (IPC)
- **Decision**: Cached active locked package details directly inside `WatchdogAccessibilityService` in a `ConcurrentHashMap` updated via native module calls and local SQLite queries.
- **Rationale**: Avoids blocking the accessibility service thread or relying on async JS bridge calls on high-frequency `TYPE_WINDOW_STATE_CHANGED` Android events.

## 3. Pure TypeScript Rule Engine & Framework Independence
- **Decision**: Strict separation of the Rule Engine module (`src/rule-engine/`) from any React Native imports (`react-native`, `op-sqlite`, UI components).
- **Rationale**: Keeps trigger/limit/cooldown math completely testable in pure Node.js environments using `jest` and property-based testing (`fast-check`), preventing framework lock-in or emulator requirements for unit tests.

## 4. Debounce & Session Timekeeping
- **Decision**: Implemented a 4000ms debounce window on package focus changes. Continuous session time is reset to 0 only when focus is lost for longer than 4 seconds.
- **Rationale**: Prevents false continuous session resets when users briefly switch apps, check app switchers, or respond to quick system notifications.

## 5. Honest Bypass Prevention & Disclosure
- **Decision**: Implemented `DeviceAdminReceiver` for 1-tap uninstall prevention, and added honest disclosure in `OnboardingScreen.tsx` regarding OS limits (e.g. system Settings > Clear Data cannot be vetoed by third-party non-Device-Owner apps; gap detection via `UsageStatsManager` logs integrity breaches instead).
- **Rationale**: Aligns strictly with context.md §6 and AGENTS.md safety guidelines against misleading claims of invincible unbypassability on stock Android.

## 6. OEM Background Execution Resilience & Dead-Man's Switch
- **Decision**: Configured a `START_STICKY` Foreground Service (`EnforcementForegroundService`) with a low-priority notification channel (`IMPORTANCE_LOW`) and a 15-second periodic heartbeat loop.
- **Rationale**: Ensures resilience against aggressive OEM battery managers (MIUI, ColorOS, Samsung power saving) and notifies JS/system state machine if Accessibility Service drops.
