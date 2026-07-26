import { WatchedApp, Rule, BlockEvent, UsageSession } from '../rule-engine/types';

// Standalone memory-backed repository layer for Watchdog rules and settings
const memoryWatchedApps = new Map<string, WatchedApp>();
const memoryRules = new Map<string, Rule>();
const memoryBlockEvents: BlockEvent[] = [];
const memoryUsageSessions: UsageSession[] = [];
const memorySettings = new Map<string, string>();

export const Repository = {
  async getWatchedApps(): Promise<WatchedApp[]> {
    return Array.from(memoryWatchedApps.values());
  },

  async addWatchedApp(app: WatchedApp): Promise<void> {
    memoryWatchedApps.set(app.packageName, app);
  },

  async removeWatchedApp(packageName: string): Promise<void> {
    memoryWatchedApps.delete(packageName);
  },

  async getRules(): Promise<Rule[]> {
    return Array.from(memoryRules.values());
  },

  async saveRule(rule: Rule): Promise<void> {
    memoryRules.set(rule.id, rule);
  },

  async deleteRule(ruleId: string): Promise<void> {
    memoryRules.delete(ruleId);
  },

  async saveBlockEvent(event: BlockEvent): Promise<void> {
    memoryBlockEvents.push(event);
  },

  async getBlockEvents(): Promise<BlockEvent[]> {
    return [...memoryBlockEvents];
  },

  async saveUsageSession(session: UsageSession): Promise<void> {
    memoryUsageSessions.push(session);
  },

  async getUsageSessions(): Promise<UsageSession[]> {
    return [...memoryUsageSessions];
  },

  async getSetting(key: string): Promise<string | null> {
    return memorySettings.get(key) || null;
  },

  async setSetting(key: string, value: string): Promise<void> {
    memorySettings.set(key, value);
  }
};
