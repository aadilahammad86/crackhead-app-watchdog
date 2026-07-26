import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const watchedApps = sqliteTable('watched_apps', {
  packageName: text('package_name').primaryKey(),
  label: text('label').notNull(),
  addedAt: integer('added_at').notNull(),
});

export const rules = sqliteTable('rules', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  appPackageNames: text('app_package_names').notNull(), // JSON string array e.g. '["pkg1","pkg2"]'
  triggerLogic: text('trigger_logic').notNull(), // 'AND' | 'OR'
  continuousLimitMs: integer('continuous_limit_ms'),
  dailyLimitMs: integer('daily_limit_ms'),
  dailyResetTime: text('daily_reset_time').notNull().default('00:00'),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  monkMode: integer('monk_mode', { mode: 'boolean' }).notNull().default(false),
  cooldownDurationMs: integer('cooldown_duration_ms').notNull().default(1800000),
  gracePeriodMs: integer('grace_period_ms').notNull().default(0),
});

export const usageSessions = sqliteTable('usage_sessions', {
  id: text('id').primaryKey(),
  packageName: text('package_name').notNull(),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at'),
  durationMs: integer('duration_ms').notNull().default(0),
});

export const blockEvents = sqliteTable('block_events', {
  id: text('id').primaryKey(),
  ruleId: text('rule_id').notNull(),
  packageName: text('package_name').notNull(),
  triggeredAt: integer('triggered_at').notNull(),
  cooldownEndsAt: integer('cooldown_ends_at').notNull(),
  reason: text('reason').notNull(),
});

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
