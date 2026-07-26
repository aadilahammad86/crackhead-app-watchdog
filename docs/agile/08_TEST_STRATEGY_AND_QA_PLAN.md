# QA & Test Strategy Specification

## 1. Unit & Property-Based Testing Strategy
The pure TypeScript Rule Engine (`evaluator.ts`, `state-machine.ts`) is validated using **Jest** and **Fast-Check** property-based testing.

### Executing Jest Tests
```bash
npx jest
```

### Key Test Coverage Areas
1. **Package Limit Evaluation**: Verify continuous usage limit calculation across random numeric ranges.
2. **Boolean Logic (AND / OR)**: Verify multi-app rule evaluation trees under single vs. concurrent breaches.
3. **Debounce & Cooldown Handling**: Validate 3000ms debounce window and persistent cooldown expiration.
4. **Monk Mode Hardening**: Ensure rules cannot be edited or toggled off when Monk Mode is active.

## 2. Empirical Device Verification Workflow
Native Kotlin accessibility integration is verified via ADB logcat tracing on connected physical devices:

```bash
adb logcat -d | Select-String "WatchdogAccessibility", "GLOBAL_ACTION_HOME", "Usage limit breached"
```
