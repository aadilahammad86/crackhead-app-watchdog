import * as fc from 'fast-check';
import {
  evaluatePackageLimit,
  evaluateRuleForPackage,
  handleForegroundAppChange,
} from '../evaluator';
import { RuleEngineStateMachine } from '../state-machine';
import { Rule, EvaluatorState, PackageUsageState, WatchedApp } from '../types';

describe('Rule Engine - Unit & Property-Based Tests', () => {

  describe('evaluatePackageLimit', () => {
    it('returns false if limit is undefined or <= 0', () => {
      expect(evaluatePackageLimit(undefined, 1000)).toBe(false);
      expect(evaluatePackageLimit(0, 1000)).toBe(false);
      expect(evaluatePackageLimit(-10, 1000)).toBe(false);
    });

    it('returns true when currentUsage >= limit', () => {
      expect(evaluatePackageLimit(5000, 5000)).toBe(true);
      expect(evaluatePackageLimit(5000, 6000)).toBe(true);
    });

    it('returns false when currentUsage < limit', () => {
      expect(evaluatePackageLimit(5000, 4999)).toBe(false);
    });

    it('property test: evaluatePackageLimit behaves consistently for positive numbers', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000000 }),
          fc.integer({ min: 0, max: 2000000 }),
          (limit, usage) => {
            const expected = usage >= limit;
            expect(evaluatePackageLimit(limit, usage)).toBe(expected);
          }
        )
      );
    });
  });

  describe('evaluateRuleForPackage - AND / OR Logic', () => {
    const baseRule: Rule = {
      id: 'rule1',
      name: 'Test Rule',
      appPackageNames: ['com.instagram.android', 'com.tiktok.android'],
      triggerLogic: 'OR',
      continuousLimitMs: 600000, // 10 mins
      dailyResetTime: '00:00',
      enabled: true,
      cooldownDurationMs: 1800000,
    };

    it('triggers OR rule when any one package breaches continuous limit', () => {
      const packageStates = new Map<string, PackageUsageState>([
        [
          'com.instagram.android',
          {
            packageName: 'com.instagram.android',
            continuousSessionMs: 700000, // breached
            lastActiveTimestamp: Date.now(),
            dailyUsageMs: 700000,
          },
        ],
        [
          'com.tiktok.android',
          {
            packageName: 'com.tiktok.android',
            continuousSessionMs: 100000,
            lastActiveTimestamp: 0,
            dailyUsageMs: 100000,
          },
        ],
      ]);

      const result = evaluateRuleForPackage(baseRule, packageStates);
      expect(result.isTriggered).toBe(true);
      expect(result.triggeredPackages).toContain('com.instagram.android');
    });

    it('does NOT trigger AND rule until ALL packages breach their limits', () => {
      const andRule: Rule = { ...baseRule, triggerLogic: 'AND' };

      const packageStates = new Map<string, PackageUsageState>([
        [
          'com.instagram.android',
          {
            packageName: 'com.instagram.android',
            continuousSessionMs: 700000, // breached
            lastActiveTimestamp: Date.now(),
            dailyUsageMs: 700000,
          },
        ],
        [
          'com.tiktok.android',
          {
            packageName: 'com.tiktok.android',
            continuousSessionMs: 100000, // not breached
            lastActiveTimestamp: 0,
            dailyUsageMs: 100000,
          },
        ],
      ]);

      const partialResult = evaluateRuleForPackage(andRule, packageStates);
      expect(partialResult.isTriggered).toBe(false);

      // Now set second package as breached too
      packageStates.set('com.tiktok.android', {
        packageName: 'com.tiktok.android',
        continuousSessionMs: 800000, // breached
        lastActiveTimestamp: Date.now(),
        dailyUsageMs: 800000,
      });

      const fullResult = evaluateRuleForPackage(andRule, packageStates);
      expect(fullResult.isTriggered).toBe(true);
      expect(fullResult.triggeredPackages).toHaveLength(2);
    });

    it('property test: OR rule triggers if at least one package exceeds limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1000, max: 5000 }),
          fc.integer({ min: 0, max: 10000 }),
          fc.integer({ min: 0, max: 10000 }),
          (limit, usageA, usageB) => {
            const rule: Rule = {
              ...baseRule,
              triggerLogic: 'OR',
              continuousLimitMs: limit,
            };
            const packageStates = new Map<string, PackageUsageState>([
              [
                'com.instagram.android',
                {
                  packageName: 'com.instagram.android',
                  continuousSessionMs: usageA,
                  lastActiveTimestamp: Date.now(),
                  dailyUsageMs: usageA,
                },
              ],
              [
                'com.tiktok.android',
                {
                  packageName: 'com.tiktok.android',
                  continuousSessionMs: usageB,
                  lastActiveTimestamp: Date.now(),
                  dailyUsageMs: usageB,
                },
              ],
            ]);

            const res = evaluateRuleForPackage(rule, packageStates);
            const expectedTrigger = usageA >= limit || usageB >= limit;
            expect(res.isTriggered).toBe(expectedTrigger);
          }
        )
      );
    });
  });

  describe('Debounce & Cooldown Handling', () => {
    it('maintains continuous session if app switch occurs within debounce window (3000ms)', () => {
      const now = 1000000;
      const initialWatchedApp: WatchedApp = {
        packageName: 'com.social.app',
        label: 'Social',
        addedAt: now,
      };

      const sm = new RuleEngineStateMachine();
      sm.addWatchedApp(initialWatchedApp);

      // First focus
      sm.onForegroundAppChanged('com.social.app', now);

      // App loses focus for 2 seconds (within 4s debounce)
      sm.onForegroundAppChanged('com.other.app', now + 2000);

      // App regained focus
      sm.onForegroundAppChanged('com.social.app', now + 2500);

      const state = sm.getState();
      const pState = state.packageStates.get('com.social.app');
      expect(pState).toBeDefined();
      expect(pState?.continuousSessionMs).toBeGreaterThan(0);
    });

    it('resets continuous session if app switch exceeds debounce window (> 4000ms)', () => {
      const now = 1000000;
      const sm = new RuleEngineStateMachine();
      sm.addWatchedApp({ packageName: 'com.social.app', label: 'Social', addedAt: now });

      sm.onForegroundAppChanged('com.social.app', now);
      sm.onForegroundAppChanged('com.other.app', now + 10000); // 10s away (exceeds debounce)

      const state = sm.getState();
      const pState = state.packageStates.get('com.social.app');
      expect(pState?.continuousSessionMs).toBe(0);
    });

    it('enforces active cooldown until cooldownEndsAt expires', () => {
      const now = 1000000;
      const sm = new RuleEngineStateMachine();
      sm.addWatchedApp({ packageName: 'com.social.app', label: 'Social', addedAt: now });
      sm.addOrUpdateRule({
        id: 'r1',
        name: 'Instant Limit',
        appPackageNames: ['com.social.app'],
        triggerLogic: 'OR',
        continuousLimitMs: 100, // 100ms
        dailyResetTime: '00:00',
        enabled: true,
        cooldownDurationMs: 60000, // 60s cooldown
      });

      // App running for 200ms -> breaches continuous limit
      sm.onForegroundAppChanged('com.social.app', now);
      const blocks1 = sm.onForegroundAppChanged('com.social.app', now + 200);

      expect(blocks1.has('com.social.app')).toBe(true);

      // 30 seconds later (within cooldown), reopening app immediately re-triggers enforcement
      const blocks2 = sm.onForegroundAppChanged('com.social.app', now + 30000);
      expect(blocks2.has('com.social.app')).toBe(true);

      // 70 seconds later (cooldown expired)
      const blocks3 = sm.onForegroundAppChanged('com.other.app', now + 70000);
      expect(blocks3.has('com.social.app')).toBe(false);
    });
  });

  describe('Monk Mode & Fail-Closed Safety Bounds', () => {
    it('prevents modifying or disabling rules while Monk Mode is active', () => {
      const sm = new RuleEngineStateMachine();
      sm.addOrUpdateRule({
        id: 'monk_rule',
        name: 'Monk Rule',
        appPackageNames: ['com.distracting.app'],
        triggerLogic: 'OR',
        dailyLimitMs: 300000,
        dailyResetTime: '00:00',
        enabled: true,
        cooldownDurationMs: 3600000,
      });

      sm.activateMonkMode(3600000, Date.now()); // 1 hour Monk mode

      // Attempting to disable rule should throw error
      expect(() => {
        sm.addOrUpdateRule({
          id: 'monk_rule',
          name: 'Monk Rule',
          appPackageNames: ['com.distracting.app'],
          triggerLogic: 'OR',
          dailyLimitMs: 300000,
          dailyResetTime: '00:00',
          enabled: false,
          cooldownDurationMs: 3600000,
        });
      }).toThrow('MONK_MODE_LOCKED');

      // Attempting to delete rule should throw error
      expect(() => {
        sm.deleteRule('monk_rule');
      }).toThrow('MONK_MODE_LOCKED');
    });

    it('enforces fail-closed protection when activated', () => {
      const sm = new RuleEngineStateMachine();
      sm.addWatchedApp({ packageName: 'com.test.app', label: 'Test', addedAt: Date.now() });

      sm.setFailClosed(true);

      const blocks = sm.onForegroundAppChanged('com.test.app', Date.now());
      expect(blocks.has('com.test.app')).toBe(true);
      expect(blocks.get('com.test.app')?.reason).toContain('Fail-Closed');
    });
  });
});
