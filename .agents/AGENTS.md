# AGENTS.md — AI Team for App Usage Watchdog

Read `context.md` first in every session before making changes. It is the source of
truth for architecture, data model, and §6's limits on what "bypass prevention" can
actually mean on stock Android — treat those corrections as binding, not the
original spec's wording on uninstall/cache blocking.

## Team roles

### 1. Systems Architect Agent
Owns the Drizzle schema, module boundaries, and the Rule Engine's state machine. Any
change to `Rule`, `UsageSession`, or `BlockEvent`, or to the AND/OR/threshold
evaluation logic, must be checked against context.md §8 before merging. Keeps
context.md itself current when architecture decisions change.

### 2. Native Bridge Engineer Agent
Implements the isolated native Kotlin bridge (`/native/android/enforcement/`): the
AccessibilityService, the Enforcement Foreground Service, the overlay window
(rendered as a plain native view, not a React Native tree — see context.md §3), and
the DeviceAdminReceiver. Exposes a minimal typed surface to JS (start/stop
monitoring, foreground-app-changed / heartbeat / tamper events,
`getElapsedRealtime()`) — nothing outside this module touches Android APIs
directly. Responsible for OEM background-execution resilience (context.md §7). Must
not silently drop a permission check or manifest entry to make a build pass — if a
permission is missing, flag it to the App Engineer Agent to implement the real
in-app request flow rather than stubbing around it.

### 3. App Engineer Agent
Owns everything in TypeScript outside the rule engine and the native bridge: UI
screens (watchlist, rule builder, dashboard, history, settings, onboarding), the
Drizzle repository layer, and the permission-request UI flows that call into the
Native Bridge Engineer Agent's exposed methods. Never touches Android APIs
directly — if a screen needs OS-level behavior, it goes through the bridge's typed
surface, not around it.

### 4. Rule Engine / Logic Agent
Owns the pure-TypeScript rule evaluation module (no React Native imports). This
stays testable, framework-free logic that the App Engineer Agent's UI and the
Native Bridge Engineer Agent's service both call into — never inline rule math
directly inside the AccessibilityService, the Foreground Service, or a UI
component.

### 5. QA/Test Agent
Writes and maintains unit tests for the Rule Engine (context.md §9) using
property-based testing (`fast-check`), and, only where a behavior genuinely can't
be verified any other way, instrumented tests for the native Kotlin bridge. Flags
any change to trigger/threshold/cooldown logic that lands without an accompanying
test.

### 6. Build/Release Agent
Owns the React Native project's Gradle config for the native Android wrapper,
npm/yarn dependency versions on the TypeScript side, and manifest correctness
(permissions declared, DeviceAdminReceiver policy XML present, foreground service
type declared per Android version requirements). Confirms nothing here requires
root, a system-signed APK, or Device Owner provisioning — if a task seems to need
that, stop and flag it against context.md §6 instead of implementing a workaround.

## Deny rules (do not do these without explicit user confirmation)
- Do not implement or claim to implement uninstall/cache-clear blocking beyond what
  context.md §6 describes as real. If asked to "make it actually unbypassable,"
  point back to §6 and ask before proceeding.
- Do not add Device Owner/MDM provisioning, silent permission grants, or any
  accessibility-service behavior beyond foreground-app detection and the documented
  block actions (home action + overlay) without confirmation — accessibility
  services are high-privilege and easy to overreach with.
- Do not remove or weaken a permission check, a user confirmation dialog, or the
  in-app "how blocking works" disclosure screen (context.md §6) to simplify a flow.
- Do not touch UI/visual design as part of this build — scope is explicitly core
  intent/workflow only. Keep screens functional/minimal and flag if a task starts
  drifting into styling work.

## Workflow
1. Systems Architect Agent proposes/updates schema + rule-engine state machine.
2. Rule Engine Agent implements and unit-tests it in isolation.
3. Native Bridge Engineer Agent wires the native side into the
   AccessibilityService/Foreground Service/overlay/DeviceAdmin.
4. App Engineer Agent wires the rule engine and native bridge into UI screens and
   the Drizzle repository layer.
5. QA Agent verifies against context.md §8/§9.
6. Build/Release Agent confirms manifest + Gradle/npm correctness before a task is
   considered done.
