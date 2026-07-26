# System Requirements Specification (SRS)

## 1. Functional Requirements (FR)

### FR-1: Real-Time Accessibility Monitoring
- **FR-1.1**: `WatchdogAccessibilityService` MUST run on Android main looper and stream foreground app package changes.
- **FR-1.2**: Events MUST be captured using `typeAllMask` and `flagIncludeNotImportantViews`.

### FR-2: Usage Rule Evaluation
- **FR-2.1**: Continuous session limit breaches MUST trigger when `now - sessionStartTimestampMs >= limitMs`.
- **FR-2.2**: App switches occurring within a 3000ms debounce window MUST maintain the active session.
- **FR-2.3**: Rules MUST support boolean AND/OR threshold evaluations across multiple watched packages.

### FR-3: Cooldown & Enforcement Actions
- **FR-3.1**: Breach of a rule MUST trigger `performGlobalAction(GLOBAL_ACTION_HOME)`.
- **FR-3.2**: Target package MUST be placed in `blockedPackages` for a 30-minute default cooldown.
- **FR-3.3**: Reopening a package during cooldown MUST trigger immediate Home redirection and update the live push notification.

## 2. Non-Functional Requirements (NFR)

### NFR-1: Performance & Battery Optimization
- CPU utilization of the background watchdog service MUST remain < 1.0% on idle.
- Memory consumption MUST remain < 35MB RAM.

### NFR-2: Compatibility
- Fully compatible with Android 10 (API 29) through Android 14 (API 34).
- Resilient on Xiaomi MIUI / HyperOS and Samsung OneUI OEM distributions.
