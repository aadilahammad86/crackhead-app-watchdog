# Data Model & State Machine Specification

## 1. Data Model (Drizzle Schema / TypeScript Types)

### `WatchedApp`
```typescript
interface WatchedApp {
  packageName: string; // Primary key (e.g. "com.instagram.android")
  label: string;       // Display name (e.g. "Instagram")
  addedAt: number;     // Unix timestamp (ms)
}
```

### `Rule`
```typescript
interface Rule {
  id: string;                      // Unique UUID
  name: string;                    // Rule name
  appPackageNames: string[];       // Array of target package names
  operator: 'AND' | 'OR';          // Logic evaluation operator
  continuousLimitMs?: number;      // Max consecutive use (ms)
  dailyLimitMs?: number;           // Max cumulative daily use (ms)
  cooldownDurationMs: number;      // Block duration (ms) [default: 1800000]
  enabled: boolean;                // Toggle status
}
```

### `BlockDetails` (Native Kotlin)
```kotlin
data class BlockDetails(
    val packageName: String,
    val reason: String,
    val cooldownEndsAtMs: Long
)
```

## 2. Rule Engine State Machine

```
               [ App Focused ]
                      │
                      ▼
            ┌───────────────────┐
            │   SESSION_ACTIVE  │ (Session Start Timestamp Recorded)
            └─────────┬─────────┘
                      │
            Session Duration >= Limit
                      │
                      ▼
            ┌───────────────────┐
            │   LIMIT_BREACHED  │ (Home Action + Live Cooldown Push Notification)
            └─────────┬─────────┘
                      │
            Cooldown Ends (30 mins)
                      │
                      ▼
            ┌───────────────────┐
            │   SESSION_ACTIVE  │ (Normal Monitoring Resumed)
            └───────────────────┘
```
