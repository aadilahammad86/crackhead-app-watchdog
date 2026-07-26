import {
  Rule,
  PackageUsageState,
  RuleEvaluationResult,
  BlockEvent,
  EvaluatorState,
  UsageSession,
} from './types';

export const DEFAULT_DEBOUNCE_MS = 4000;

export function evaluatePackageLimit(
  limitMs: number | undefined,
  currentUsageMs: number
): boolean {
  if (limitMs === undefined || limitMs === null || limitMs <= 0) {
    return false;
  }
  return currentUsageMs >= limitMs;
}

export function evaluateRuleForPackage(
  rule: Rule,
  packageStates: Map<string, PackageUsageState>
): RuleEvaluationResult {
  if (!rule.enabled) {
    return { ruleId: rule.id, isTriggered: false, triggeredPackages: [] };
  }

  const triggeredPackages: string[] = [];

  for (const pkg of rule.appPackageNames) {
    const pState = packageStates.get(pkg) || {
      packageName: pkg,
      continuousSessionMs: 0,
      lastActiveTimestamp: 0,
      dailyUsageMs: 0,
    };

    const continuousTriggered = evaluatePackageLimit(
      rule.continuousLimitMs,
      pState.continuousSessionMs
    );
    const dailyTriggered = evaluatePackageLimit(
      rule.dailyLimitMs,
      pState.dailyUsageMs
    );

    if (continuousTriggered || dailyTriggered) {
      triggeredPackages.push(pkg);
    }
  }

  let isTriggered = false;

  if (rule.triggerLogic === 'AND') {
    isTriggered =
      rule.appPackageNames.length > 0 &&
      triggeredPackages.length === rule.appPackageNames.length;
  } else {
    // 'OR' logic
    isTriggered = triggeredPackages.length > 0;
  }

  const result: RuleEvaluationResult = {
    ruleId: rule.id,
    isTriggered,
    triggeredPackages: isTriggered ? triggeredPackages : [],
  };

  if (isTriggered) {
    result.reason = `Rule "${rule.name}" triggered (${rule.triggerLogic} logic met)`;
  }

  return result;
}

export function handleForegroundAppChange(
  state: EvaluatorState,
  newPackageName: string,
  nowTimestamp: number,
  debounceWindowMs: number = DEFAULT_DEBOUNCE_MS
): {
  state: EvaluatorState;
  blocksToEnforce: Map<string, { reason: string; cooldownEndsAtMs: number }>;
} {
  const updatedPackageStates = new Map(state.packageStates);
  const updatedActiveBlockEvents = new Map(state.activeBlockEvents);

  // Clean up expired cooldown block events
  for (const [pkg, event] of updatedActiveBlockEvents.entries()) {
    if (nowTimestamp >= event.cooldownEndsAt) {
      updatedActiveBlockEvents.delete(pkg);
    }
  }

  // Update session duration for previous active apps
  for (const [pkg, pState] of updatedPackageStates.entries()) {
    if (pkg === newPackageName) {
      // Package gained focus or remains in focus
      const timeDiff = pState.lastActiveTimestamp > 0
        ? Math.max(0, nowTimestamp - pState.lastActiveTimestamp)
        : 0;

      // Check debounce: if focus was lost recently within debounce window, maintain continuous session
      const isDebouncedResume =
        pState.lastActiveTimestamp > 0 &&
        nowTimestamp - pState.lastActiveTimestamp <= debounceWindowMs;

      const newContinuous = isDebouncedResume || pState.continuousSessionMs > 0
        ? pState.continuousSessionMs + timeDiff
        : timeDiff;

      updatedPackageStates.set(pkg, {
        packageName: pkg,
        continuousSessionMs: newContinuous,
        lastActiveTimestamp: nowTimestamp,
        dailyUsageMs: pState.dailyUsageMs + timeDiff,
      });
    } else if (pState.lastActiveTimestamp > 0) {
      // App lost focus
      const timeSinceFocusLost = nowTimestamp - pState.lastActiveTimestamp;

      if (timeSinceFocusLost > debounceWindowMs) {
        // Debounce period passed; reset continuous session to 0
        updatedPackageStates.set(pkg, {
          ...pState,
          continuousSessionMs: 0,
          lastActiveTimestamp: 0,
        });
      }
    }
  }

  // Ensure new package state exists if it's watched
  if (state.watchedApps.has(newPackageName) && !updatedPackageStates.has(newPackageName)) {
    updatedPackageStates.set(newPackageName, {
      packageName: newPackageName,
      continuousSessionMs: 0,
      lastActiveTimestamp: nowTimestamp,
      dailyUsageMs: 0,
    });
  }

  const blocksToEnforce = new Map<string, { reason: string; cooldownEndsAtMs: number }>();

  // If system is fail-closed, enforce block on all watched apps immediately
  if (state.failClosedActive) {
    for (const pkg of state.watchedApps.keys()) {
      blocksToEnforce.set(pkg, {
        reason: 'Fail-Closed Enforcement Active',
        cooldownEndsAtMs: nowTimestamp + 3600000,
      });
    }
    return {
      state: {
        ...state,
        packageStates: updatedPackageStates,
        activeBlockEvents: updatedActiveBlockEvents,
      },
      blocksToEnforce,
    };
  }

  // Check active cooldowns first
  const existingBlock = updatedActiveBlockEvents.get(newPackageName);
  if (existingBlock && nowTimestamp < existingBlock.cooldownEndsAt) {
    blocksToEnforce.set(newPackageName, {
      reason: existingBlock.reason,
      cooldownEndsAtMs: existingBlock.cooldownEndsAt,
    });
  }

  // Evaluate rules against current package states
  for (const rule of state.rules.values()) {
    if (!rule.enabled) continue;

    const evalResult = evaluateRuleForPackage(rule, updatedPackageStates);

    if (evalResult.isTriggered) {
      const cooldownEndsAtMs = nowTimestamp + (rule.cooldownDurationMs || 1800000); // 30 min default

      for (const pkg of evalResult.triggeredPackages) {
        const blockEvent: BlockEvent = {
          id: `${rule.id}_${pkg}_${nowTimestamp}`,
          ruleId: rule.id,
          packageName: pkg,
          triggeredAt: nowTimestamp,
          cooldownEndsAt: cooldownEndsAtMs,
          reason: evalResult.reason || `Rule ${rule.name} breached`,
        };

        updatedActiveBlockEvents.set(pkg, blockEvent);
        blocksToEnforce.set(pkg, {
          reason: blockEvent.reason,
          cooldownEndsAtMs,
        });
      }
    }
  }

  return {
    state: {
      ...state,
      packageStates: updatedPackageStates,
      activeBlockEvents: updatedActiveBlockEvents,
      currentForegroundPackage: newPackageName,
    },
    blocksToEnforce,
  };
}

export function resetDailyUsage(
  state: EvaluatorState,
  resetTimestamp: number
): EvaluatorState {
  const updatedPackageStates = new Map(state.packageStates);

  for (const [pkg, pState] of updatedPackageStates.entries()) {
    updatedPackageStates.set(pkg, {
      ...pState,
      dailyUsageMs: 0,
    });
  }

  return {
    ...state,
    packageStates: updatedPackageStates,
  };
}
