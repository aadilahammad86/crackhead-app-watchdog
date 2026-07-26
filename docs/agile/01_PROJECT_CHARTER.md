# Agile Project Charter: Crackhead App Usage Watchdog

## 1. Project Vision & Purpose
**Crackhead** is a high-reliability, local-first Android application usage enforcement watchdog. Its core purpose is to empower users to enforce self-imposed app usage rules (continuous session limits, daily cumulative limits, schedule windows) with strict, OS-level enforcement.

## 2. Core Business & User Goals
- **Deterministic Usage Enforcement**: Trigger Home screen redirection and live cooldown notifications instantly when session thresholds are breached.
- **Fail-Closed Protection**: Maintain watchdog monitoring resilience even if OEM background optimization or low-memory conditions attempt to terminate process threads.
- **Monk Mode Hardening**: Provide optional unmodifiable lock windows to prevent impulse rule edits or watchdog deactivation.
- **Local-First & Private**: Zero external cloud dependency or analytics telemetry; all usage logs and rule evaluation remain 100% on-device.

## 3. Agile Team Structure & Roles
Per `AGENTS.md`, team operational responsibilities are divided into specialized domain roles:

| Role | Domain / Ownership |
| :--- | :--- |
| **Systems Architect** | Schema design, state machine specification, context.md compliance. |
| **Native Bridge Engineer** | Isolated Kotlin module (`WatchdogAccessibilityService`, `EnforcementForegroundService`, Native Bridge). |
| **App Engineer** | React Native UI screens (Watchlist, Rule Builder, Settings, Permissions). |
| **Rule Engine / Logic Engineer** | Pure TypeScript rule evaluation engine (`evaluator.ts`, `state-machine.ts`). |
| **QA / Test Engineer** | Fast-Check property-based unit testing and native integration suites. |
| **Build & Release Engineer** | Gradle configuration, Hermes standalone compilation, AndroidManifest permissions. |

## 4. Key Success Metrics (KPIs)
- **Zero Drift Enforcement Accuracy**: Limit breach triggered within ±200ms of configured duration threshold.
- **Background Resilience**: Service auto-restarts within 3000ms if killed by OS memory manager.
- **Zero Crash Rate**: 100% crash-free sessions across target devices (Android 10 - 14).
