# Product Backlog & User Stories

## Epic 1: OS Accessibility & Foreground App Detection
- **US-101**: As a user, I want the watchdog to detect when I launch a target app in real time so usage timing starts accurately. *(5 Story Points)*
- **US-102**: As a system, the accessibility service must capture `typeAllMask` events across OEM skins (MIUI, OneUI) so background activity transitions are never missed. *(8 Story Points)*

## Epic 2: Real-Time Rule Evaluation Engine
- **US-201**: As a user, I want continuous session limits (e.g., 60s max consecutive use) to enforce automatic Home redirection upon breach. *(8 Story Points)*
- **US-202**: As a user, I want daily cumulative usage limits to track total app duration across multiple sessions. *(5 Story Points)*
- **US-203**: As a system, rule logic must support AND/OR logic combinations across multiple watched apps. *(5 Story Points)*

## Epic 3: Enforcement & Live Notifications
- **US-301**: As a user, when an app breaches its limit, I want an automatic `GLOBAL_ACTION_HOME` redirection to kick me off the app immediately. *(5 Story Points)*
- **US-302**: As a user, during an active 30-minute cooldown, I want a high-priority push notification showing a live-ticking countdown timer (`The app is blocked temporarily`). *(8 Story Points)*

## Epic 4: Watchlist & Installed Apps Picker
- **US-401**: As a user, I want a multi-select modal displaying all non-system installed apps with search filtering so I can easily select target apps to monitor. *(8 Story Points)*
- **US-402**: As a user, I want to manage my watchlisted apps while ensuring active Monk Mode blocks removals. *(3 Story Points)*

## Epic 5: System Permissions & Onboarding
- **US-501**: As a user, I want a clear permission status screen that guides me to grant Accessibility, Usage Access, Overlay, Push Notifications, Device Admin, and Battery Optimization Exclusion. *(5 Story Points)*
