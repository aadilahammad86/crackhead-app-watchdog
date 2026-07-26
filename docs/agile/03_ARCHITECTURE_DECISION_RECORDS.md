# Architecture Decision Records (ADRs)

## ADR 001: Isolated Native Kotlin Enforcement Bridge
- **Status**: Approved & Implemented
- **Context**: Accessing Android OS Accessibility, DeviceAdmin, and Foreground Service APIs directly from React Native JS thread introduces race conditions and thread pauses.
- **Decision**: Encapsulate all Android system API calls inside `/android/app/src/main/java/com/crackhead/enforcement/`. Expose a minimal, strictly-typed bridge (`EnforcementModule`) to JS.
- **Consequence**: JS UI and Rule Engine remain completely decoupled from OS internals.

## ADR 002: Deterministic Timestamp Subtraction Ticker
- **Status**: Approved & Implemented
- **Context**: Incrementing session duration via a periodic +1000ms counter suffers from timer drift when OEM memory managers throttle background threads.
- **Decision**: Compute elapsed session time using exact system timestamp subtraction (`now = System.currentTimeMillis() - startMs`).
- **Consequence**: Limit breaches trigger deterministically at 60.00s with zero timing drift.

## ADR 003: OEM Accessibility Event Mask (`typeAllMask`)
- **Status**: Approved & Implemented
- **Context**: Standard `typeWindowStateChanged` accessibility events fail to detect window transitions on custom OEM skins (Xiaomi MIUI/HyperOS, Samsung OneUI).
- **Decision**: Configure `accessibility_service_config.xml` with `android:accessibilityEventTypes="typeAllMask"` and `flagIncludeNotImportantViews`.
- **Consequence**: 100% foreground detection reliability across all OEM Android distributions.

## ADR 004: Native Cooldown Persistence & Live Push Notification
- **Status**: Approved & Implemented
- **Context**: Restricting app usage during an active 30-minute cooldown required real-time user feedback without intrusive full-screen overlay dialogs.
- **Decision**: Maintain un-expired block events inside Kotlin's `blockedPackages` map and render a high-priority Android Push Notification with a live-ticking countdown timer (`The app is blocked temporarily`).
- **Consequence**: Reopening blocked apps immediately triggers Home redirection while keeping the user informed via status bar notifications.
