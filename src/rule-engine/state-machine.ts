import {
  EvaluatorState,
  Rule,
  WatchedApp,
  BlockEvent,
  PackageUsageState,
} from './types';
import { handleForegroundAppChange, resetDailyUsage } from './evaluator';

export class RuleEngineStateMachine {
  private state: EvaluatorState;

  constructor(initialState?: Partial<EvaluatorState>) {
    this.state = {
      watchedApps: initialState?.watchedApps || new Map(),
      rules: initialState?.rules || new Map(),
      packageStates: initialState?.packageStates || new Map(),
      activeBlockEvents: initialState?.activeBlockEvents || new Map(),
      monkModeActive: initialState?.monkModeActive || false,
      monkModeExpiresAt: initialState?.monkModeExpiresAt,
      failClosedActive: initialState?.failClosedActive || false,
    };
  }

  public getState(): EvaluatorState {
    return {
      watchedApps: new Map(this.state.watchedApps),
      rules: new Map(this.state.rules),
      packageStates: new Map(this.state.packageStates),
      activeBlockEvents: new Map(this.state.activeBlockEvents),
      monkModeActive: this.state.monkModeActive,
      monkModeExpiresAt: this.state.monkModeExpiresAt,
      failClosedActive: this.state.failClosedActive,
    };
  }

  public addWatchedApp(app: WatchedApp) {
    this.state.watchedApps.set(app.packageName, app);
  }

  public removeWatchedApp(packageName: string): boolean {
    if (this.state.monkModeActive) {
      throw new Error('MONK_MODE_LOCKED: Cannot modify watchlist while Monk Mode is active.');
    }
    return this.state.watchedApps.delete(packageName);
  }

  public addOrUpdateRule(rule: Rule) {
    if (this.state.monkModeActive) {
      const existing = this.state.rules.get(rule.id);
      if (existing) {
        // Monk mode safety limit: rules cannot be disabled or weakened while monk mode is active
        if (!rule.enabled && existing.enabled) {
          throw new Error('MONK_MODE_LOCKED: Cannot disable rules while Monk Mode is active.');
        }
      }
    }
    this.state.rules.set(rule.id, rule);
  }

  public deleteRule(ruleId: string): boolean {
    if (this.state.monkModeActive) {
      throw new Error('MONK_MODE_LOCKED: Cannot delete rules while Monk Mode is active.');
    }
    return this.state.rules.delete(ruleId);
  }

  public activateMonkMode(durationMs: number, nowTimestamp: number) {
    this.state.monkModeActive = true;
    this.state.monkModeExpiresAt = nowTimestamp + durationMs;
  }

  public updateMonkModeStatus(nowTimestamp: number) {
    if (this.state.monkModeActive && this.state.monkModeExpiresAt) {
      if (nowTimestamp >= this.state.monkModeExpiresAt) {
        this.state.monkModeActive = false;
        this.state.monkModeExpiresAt = undefined;
      }
    }
  }

  public setFailClosed(active: boolean) {
    this.state.failClosedActive = active;
  }

  public onForegroundAppChanged(
    packageName: string,
    nowTimestamp: number
  ): Map<string, { reason: string; cooldownEndsAtMs: number }> {
    this.updateMonkModeStatus(nowTimestamp);
    const result = handleForegroundAppChange(this.state, packageName, nowTimestamp);
    this.state = result.state;
    return result.blocksToEnforce;
  }

  public tick(
    nowTimestamp: number
  ): Map<string, { reason: string; cooldownEndsAtMs: number }> {
    this.updateMonkModeStatus(nowTimestamp);
    if (!this.state.currentForegroundPackage) {
      return new Map();
    }
    const result = handleForegroundAppChange(
      this.state,
      this.state.currentForegroundPackage,
      nowTimestamp
    );
    this.state = result.state;
    return result.blocksToEnforce;
  }

  public triggerDailyReset(nowTimestamp: number) {
    this.state = resetDailyUsage(this.state, nowTimestamp);
  }
}
