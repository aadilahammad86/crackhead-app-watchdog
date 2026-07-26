# Threat Model & Fail-Closed Safety Specification

## 1. Stock Android Boundaries Disclosure (context.md §6 Compliance)
Per `context.md` §6, Stock Android user-space applications cannot block uninstallation or force-stop cache clearing without root, system-signed signatures, or MDM Device Owner provisioning. Crackhead adheres strictly to stock Android boundaries:

- **Supported Enforcement**: Home screen redirection, live status notifications, background monitoring via Accessibility & Foreground Services, optional Device Admin uninstall confirmation step.
- **Unbypassable Limits**: Crackhead makes zero misleading claims regarding kernel-level or root-level uninstall blocking.

## 2. Threat Analysis & Defensive Strategy

| Threat / Bypass Vector | Mitigation Mechanism |
| :--- | :--- |
| **OS Memory Termination** | `EnforcementForegroundService` restarts via `START_STICKY` + dead-man's switch heartbeat. |
| **Timer Throttling by OEM** | Exact system timestamp subtraction (`now - startMs`) replaces interval increments. |
| **Impulse Rule Deletion** | Monk Mode locks Rule Builder and Watchlist modifications while active. |
| **State Sync Wipeout** | Native Kotlin `updateBlockedPackages()` preserves active native block entries during JS sync loops. |
| **Fail-Closed Mode** | When Emergency Fail-Closed protection is activated, all monitored packages trigger immediate Home redirection. |
