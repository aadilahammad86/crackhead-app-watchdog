# CONTEXT.md — App Usage Watchdog (Android)

Read this before touching any code. This is the source of truth for architecture,
data model, and — critically — §6's limits on what "bypass prevention" can actually
mean on stock Android. The original feature spec's wording on uninstall/cache
blocking is aspirational; it has been corrected here to what's technically real.

## 1. What this app is
A native Android app that lets a user watch specific apps, define usage-based rules
(continuous-session and daily time limits, with AND/OR trigger logic across multiple
watched apps), and enforce those rules in real time by blocking access to the
triggered app(s) until a cooldown ends.

Out of scope for this build: cosmetic UI/theming, onboarding illustrations,
multi-device sync, any cloud backend. This is a fully on-device, offline-first app.

## 2. Platform & stack
- Language: TypeScript via React Native (bare workflow, not Expo managed — this
  project needs full control over AndroidManifest.xml, custom native modules, and
  Gradle). This covers ~95% of the app: UI, rule configuration, dashboards, and
  business logic. A small, isolated native Kotlin bridge handles the OS-level
  hooks that have no JS equivalent (see §2a).
- Min SDK: 26 (Android 8.0) — needed for foreground service notification-channel
  behavior. Target/compile SDK: latest stable at build time.
- Architecture: a pure-TypeScript Rule Engine module (single source of truth for
  trigger logic) + a Drizzle-backed repository layer, with the native bridge
  exposing a minimal typed surface to JS.
- Local Database: SQLite via Drizzle ORM (Postgres-flavored schema/query syntax,
  fully on-device, no server, no network dependency) — replaces Room.
- Background work: a long-running Foreground Service ("Enforcement Service") +
  WorkManager for scheduled daily resets + a BOOT_COMPLETED BroadcastReceiver —
  same as before, now living inside the native bridge module rather than being
  the whole app.
- Dependency injection: not needed at this scale — a simple typed context/service
  locator is enough on the TypeScript side; the native bridge module is small
  enough not to need DI either.
- Build: React Native CLI + Gradle (Kotlin DSL) for the native Android project
  underneath it — this doesn't go away, it's just thinner now, scoped mostly to
  the enforcement bridge and RN's own native wiring. npm/yarn for JS dependencies.

### 2a. Why some Kotlin is unavoidable
There's no JS/React Native equivalent for Android's AccessibilityService,
`GLOBAL_ACTION_HOME`, `DeviceAdminReceiver`, or a `TYPE_APPLICATION_OVERLAY`
window — these are OS primitives that only exist via native APIs. This is a
platform limitation, not a stack preference: any app that actually blocks another
app on Android goes through this same native surface regardless of language. The
bridge is kept to the smallest footprint that makes that possible; everything else
is TypeScript.

## 3. Core enforcement mechanism (how blocking actually works on Android)
There is no public Android API that lets a third-party app "block" another app
outright. The two viable, Play-Store-legal building blocks, both implemented in the
native bridge (`/native/android/enforcement/`) and surfaced to the TypeScript app
as events:

1. **AccessibilityService** — subscribes to `TYPE_WINDOW_STATE_CHANGED` events to
   detect which package is currently in the foreground in near-real time. This is
   how essentially every published screen-time/self-control app on the Play Store
   does foreground-app detection, since there's no other reliable public hook.
2. When a watched app enters the foreground and its governing rule is already
   tripped, the Enforcement Service:
   - Calls `performGlobalAction(GLOBAL_ACTION_HOME)` to return to the home screen.
   - Optionally raises a `TYPE_APPLICATION_OVERLAY` window (via `SYSTEM_ALERT_WINDOW`)
     showing the block/cooldown message. This overlay is rendered as a **plain
     native view, not a React Native view tree** — it needs to display reliably
     even if the JS bridge is busy, unresponsive, or hasn't started yet after a
     reboot.
3. **UsageStatsManager** (`PACKAGE_USAGE_STATS`, user-granted via a special Settings
   screen) is the source of truth for *elapsed usage time*. The AccessibilityService
   is the trigger/enforcement layer; UsageStatsManager is the timekeeping layer.
   Don't derive usage time from Accessibility events alone — it drifts.

The native bridge reads active lock/tier state directly from the shared SQLite
file rather than going through JS, so enforcement keeps working even if the RN JS
engine is killed or hasn't initialized yet.

## 4. Data model (Drizzle / SQLite)
- `watchedApps: { packageName, label, addedAt }`
- `rules: { id, name, appPackageNames: string[], triggerLogic: 'AND' | 'OR',
  continuousLimitMs?, dailyLimitMs?, dailyResetTime, enabled }`
- `usageSessions: { packageName, startedAt, endedAt, durationMs }` — raw session
  log, used to compute both continuous and rolling daily totals
- `blockEvents: { ruleId, packageName, triggeredAt, cooldownEndsAt, reason }`

## 5. Required permissions & why
- `BIND_ACCESSIBILITY_SERVICE` — foreground-app detection & enforcement (manual
  user grant in Settings > Accessibility; cannot be auto-granted)
- `PACKAGE_USAGE_STATS` — usage timing (manual user grant in Settings > Usage
  Access; cannot be auto-granted)
- `SYSTEM_ALERT_WINDOW` — block/warning overlay
- `POST_NOTIFICATIONS` (Android 13+) — foreground service + warning/cooldown notifications
- `RECEIVE_BOOT_COMPLETED` — restart the Enforcement Service after reboot
- `FOREGROUND_SERVICE` / a declared foreground service type — keep enforcement alive
- Device Admin (`DeviceAdminReceiver`) — used only for the uninstall-protection
  feature (§6). Must be a separate, explicit, skippable opt-in — never required to
  use the rest of the app.

All permission *requests* are triggered from the TypeScript UI; the native bridge
only exposes methods to check current permission status and to perform the
enforcement actions once granted.

None of the above require root or a system/OEM-signed app.

## 6. Honest limits on "bypass prevention" — read before implementing this part of the spec
- **Uninstall protection**: A `DeviceAdminReceiver` can make the app ineligible for
  one-tap uninstall while active — the user sees "this app is an active device
  administrator" instead of the normal uninstall flow. It cannot make uninstall
  impossible: the user can always go to Settings > Security > Device Admin apps and
  deactivate it, after which uninstall proceeds normally. That's a permanent OS-level
  user right; no consumer-installable app can remove it. True unbypassable
  enforcement only exists in Device Owner/MDM mode, which requires enterprise
  provisioning (factory reset + QR provisioning, or adb) and isn't realistic for a
  normal Play Store install — don't build toward it for v1.
- **Blocking "Clear Cache"/"Clear Data" from system Settings**: there is no public
  API letting a third-party (non-Device-Owner) app intercept or veto this. Don't
  implement it as a hard block. What's real instead: detect (via UsageStatsManager
  gaps or a first-run marker) that a watched app's data appears to have been reset,
  and surface that as an integrity note in this app's own log/UI.
- Surface both limits to the end user in-product (e.g. a "how blocking works"
  screen) instead of promising an invincible lock — overpromising here is a support
  and trust liability, not just a technical nit.

## 7. OEM background-execution reality
Aggressive OEM battery managers (MIUI/Xiaomi, Huawei, ColorOS/Oppo, vivo, some
Samsung power modes) routinely kill background and accessibility services
regardless of `FOREGROUND_SERVICE`. Plan for this from the start:
- Foreground Service with a persistent, low-priority notification (required anyway
  on Android 8+)
- `START_STICKY` + a WorkManager periodic health-check that restarts the
  Enforcement Service if the Accessibility connection has dropped
- A one-time in-app walkthrough pointing the user to disable battery optimization
  for the app (`ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS`) — this can't be set
  programmatically without the special permission + a user confirmation dialog

All of the above lives in the native bridge module; nothing about it changes based
on the JS-side stack.

## 8. Rule evaluation logic (core of the app — get this exactly right)
Implemented as pure TypeScript (see AGENTS.md, Rule Engine / Logic Agent). For each
enabled `Rule`:
- Maintain a rolling `dailyUsageMs` per package (reset at `dailyResetTime`, default
  midnight local time) and a `continuousSessionMs` per package (resets to 0 only
  after the app leaves the foreground for longer than a short debounce window,
  e.g. 3–5s, to avoid false resets on quick app-switcher glances).
- AND logic: rule state = TRIGGERED only once every package in `appPackageNames`
  has independently exceeded its own configured limit.
- OR logic: rule state = TRIGGERED as soon as any one package exceeds its limit.
- On transition to TRIGGERED: fire the configurable grace/warning countdown
  (can be 0 for an immediate hard block), then enforce (§3) when it elapses.
- While TRIGGERED and within `cooldownEndsAt`, any foreground event for a governed
  package re-triggers enforcement immediately — no repeated grace period.
- Persist `blockEvents` rows so history and countdowns survive process death/reboot.

## 9. Testing expectations
- Unit-test the rule engine (AND/OR logic, continuous vs. daily thresholds,
  debounce, cooldown expiry) in pure TypeScript with no React Native dependency,
  using property-based testing (`fast-check`) — highest-value surface, should not
  need an emulator.
- Instrumented tests are scoped to the native Kotlin bridge (AccessibilityService,
  overlay) only where a behavior genuinely can't be verified any other way; mock
  `UsageStatsManager` results at the boundary rather than relying on real device
  usage stats in CI.
