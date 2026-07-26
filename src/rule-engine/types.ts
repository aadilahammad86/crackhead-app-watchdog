export type TriggerLogic = 'AND' | 'OR';

export interface WatchedApp {
  packageName: string;
  label: string;
  addedAt: number;
}

export interface Rule {
  id: string;
  name: string;
  appPackageNames: string[];
  triggerLogic: TriggerLogic;
  continuousLimitMs?: number;
  dailyLimitMs?: number;
  dailyResetTime: string; // e.g. "00:00"
  enabled: boolean;
  monkMode?: boolean;
  cooldownDurationMs: number;
  gracePeriodMs?: number;
}

export interface UsageSession {
  id?: string;
  packageName: string;
  startedAt: number;
  endedAt?: number;
  durationMs: number;
}

export interface BlockEvent {
  id: string;
  ruleId: string;
  packageName: string;
  triggeredAt: number;
  cooldownEndsAt: number;
  reason: string;
}

export interface PackageUsageState {
  packageName: string;
  continuousSessionMs: number;
  lastActiveTimestamp: number;
  dailyUsageMs: number;
}

export interface RuleEngineOptions {
  debounceWindowMs?: number; // default 3000ms - 5000ms
  failClosed?: boolean;
}

export interface RuleEvaluationResult {
  ruleId: string;
  isTriggered: boolean;
  reason?: string;
  cooldownEndsAtMs?: number;
  triggeredPackages: string[];
}

export interface EvaluatorState {
  watchedApps: Map<string, WatchedApp>;
  rules: Map<string, Rule>;
  packageStates: Map<string, PackageUsageState>;
  activeBlockEvents: Map<string, BlockEvent>; // package -> BlockEvent
  monkModeActive: boolean;
  monkModeExpiresAt?: number;
  failClosedActive: boolean;
  currentForegroundPackage?: string;
}
