import React, { useState, useEffect, useRef, Component, ErrorInfo, ReactNode } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
} from 'react-native';

import { RuleEngineStateMachine } from './rule-engine/state-machine';
import { Repository } from './db/repository';
import { NativeBridge } from './bridge/NativeBridge';
import { heartbeatService } from './services/heartbeatService';
import { resetService } from './services/resetService';
import { initDbTables } from './db/client';

import { OnboardingScreen } from './screens/OnboardingScreen';
import { PermissionRequestScreen } from './screens/PermissionRequestScreen';
import { WatchlistScreen } from './screens/WatchlistScreen';
import { RuleBuilderScreen } from './screens/RuleBuilderScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { MonkModeConfirmModal } from './components/MonkModeConfirmModal';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught Error in Crackhead UI:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>PROJECT CRACKHEAD</Text>
            <Text style={styles.errorSubtitle}>Safety System Active</Text>
            <Text style={styles.errorText}>
              {this.state.error?.message || 'An unexpected state occurred. Watchdog enforcement remains active.'}
            </Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => this.setState({ hasError: false, error: undefined })}
            >
              <Text style={styles.retryBtnText}>Reload App Interface</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

type NavTab = 'dashboard' | 'watchlist' | 'rules' | 'history' | 'settings';

function MainApp() {
  const [onboardingDone, setOnboardingDone] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');

  const [serviceRunning, setServiceRunning] = useState(false);
  const [monkModeActive, setMonkModeActive] = useState(false);
  const [monkModeExpiresAt, setMonkModeExpiresAt] = useState<number | undefined>();
  const [failClosedActive, setFailClosedActive] = useState(false);

  const [activeRulesCount, setActiveRulesCount] = useState(0);
  const [watchedAppsCount, setWatchedAppsCount] = useState(0);
  const [activeBlocksCount, setActiveBlocksCount] = useState(0);

  const [monkModalVisible, setMonkModalVisible] = useState(false);

  const engineRef = useRef(new RuleEngineStateMachine());

  useEffect(() => {
    try {
      initDbTables();
    } catch (err) {
      console.warn('initDbTables error:', err);
    }
    loadInitialData();

    // Start background listeners
    try {
      heartbeatService.startMonitoring((tamperReason) => {
        console.warn('Tamper or OS Kill Detected:', tamperReason);
        setFailClosedActive(true);
        engineRef.current.setFailClosed(true);
        syncNativeBridgeState();
      });
    } catch (err) {
      console.warn('heartbeatService error:', err);
    }

    let sub: any = null;
    try {
      sub = NativeBridge.onForegroundAppChanged((evt) => {
        const now = Date.now();
        resetService.checkAndTriggerDailyReset(engineRef.current, now);

        const blocksToEnforce = engineRef.current.onForegroundAppChanged(evt.packageName, now);
        setActiveBlocksCount(blocksToEnforce.size);

        const stateMap: Record<string, { packageName: string; reason: string; cooldownEndsAtMs: number }> = {};
        for (const [pkg, target] of blocksToEnforce.entries()) {
          stateMap[pkg] = {
            packageName: pkg,
            reason: target.reason,
            cooldownEndsAtMs: target.cooldownEndsAtMs,
          };
        }

        NativeBridge.updateBlockedPackages(stateMap, failClosedActive);
      });
    } catch (err) {
      console.warn('NativeBridge listener error:', err);
    }

    // Ticker timer (1000ms): evaluates active usage and breaches every second while in foreground
    const ticker = setInterval(() => {
      const now = Date.now();
      resetService.checkAndTriggerDailyReset(engineRef.current, now);

      const blocksToEnforce = engineRef.current.tick(now);
      setActiveBlocksCount(blocksToEnforce.size);

      const stateMap: Record<string, { packageName: string; reason: string; cooldownEndsAtMs: number }> = {};
      for (const [pkg, target] of blocksToEnforce.entries()) {
        stateMap[pkg] = {
          packageName: pkg,
          reason: target.reason,
          cooldownEndsAtMs: target.cooldownEndsAtMs,
        };
      }

      NativeBridge.updateBlockedPackages(stateMap, failClosedActive);
    }, 1000);

    return () => {
      clearInterval(ticker);
      if (sub && typeof sub.remove === 'function') {
        sub.remove();
      }
      heartbeatService.stopMonitoring();
    };
  }, [failClosedActive]);

  const loadInitialData = async () => {
    try {
      const apps = await Repository.getWatchedApps();
      const rules = await Repository.getRules();
      setWatchedAppsCount(apps.length);
      setActiveRulesCount(rules.filter((r) => r.enabled).length);

      for (const app of apps) {
        engineRef.current.addWatchedApp(app);
      }
      for (const rule of rules) {
        engineRef.current.addOrUpdateRule(rule);
        if (rule.enabled) {
          const limitMs = rule.continuousLimitMs || rule.dailyLimitMs || 60000;
          for (const pkg of rule.appPackageNames) {
            NativeBridge.configurePackageLimit(pkg, limitMs);
          }
        }
      }

      const permStatus = await NativeBridge.checkPermissions();
      setServiceRunning(permStatus.serviceRunning);
      if (permStatus.accessibility && permStatus.usageStats && permStatus.overlay) {
        setPermissionsGranted(true);
      }

      const onboardVal = await Repository.getSetting('onboarding_done');
      if (onboardVal === 'true') {
        setOnboardingDone(true);
      }

      syncNativeBridgeState();
    } catch (e) {
      console.error(e);
    }
  };

  const syncNativeBridgeState = () => {
    try {
      const currentState = engineRef.current.getState();
      const blocks = currentState.activeBlockEvents;
      const stateMap: Record<string, { packageName: string; reason: string; cooldownEndsAtMs: number }> = {};

      for (const [pkg, event] of blocks.entries()) {
        stateMap[pkg] = {
          packageName: pkg,
          reason: event.reason,
          cooldownEndsAtMs: event.cooldownEndsAt,
        };
      }

      NativeBridge.updateBlockedPackages(stateMap, currentState.failClosedActive);
    } catch (err) {
      console.warn('syncNativeBridgeState error:', err);
    }
  };

  const handleCompleteOnboarding = async () => {
    setOnboardingDone(true);
    await Repository.setSetting('onboarding_done', 'true');
  };

  const handleActivateMonkMode = (durationHours: number) => {
    const durationMs = durationHours * 3600000;
    const now = Date.now();
    engineRef.current.activateMonkMode(durationMs, now);
    setMonkModeActive(true);
    setMonkModeExpiresAt(now + durationMs);
    syncNativeBridgeState();
  };

  const handleToggleFailClosed = () => {
    const nextVal = !failClosedActive;
    setFailClosedActive(nextVal);
    engineRef.current.setFailClosed(nextVal);
    syncNativeBridgeState();
  };

  if (!onboardingDone) {
    return <OnboardingScreen onComplete={handleCompleteOnboarding} />;
  }

  if (!permissionsGranted) {
    return (
      <PermissionRequestScreen
        onAllPermissionsGranted={() => {
          setPermissionsGranted(true);
          loadInitialData();
        }}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0F172A" />

      <View style={styles.body}>
        {currentTab === 'dashboard' && (
          <DashboardScreen
            serviceRunning={serviceRunning}
            monkModeActive={monkModeActive}
            monkModeExpiresAt={monkModeExpiresAt}
            failClosedActive={failClosedActive}
            activeRulesCount={activeRulesCount}
            watchedAppsCount={watchedAppsCount}
            activeBlocksCount={activeBlocksCount}
            onOpenMonkModal={() => setMonkModalVisible(true)}
            onToggleFailClosed={handleToggleFailClosed}
          />
        )}
        {currentTab === 'watchlist' && (
          <WatchlistScreen
            monkModeActive={monkModeActive}
            onWatchlistChanged={loadInitialData}
          />
        )}
        {currentTab === 'rules' && (
          <RuleBuilderScreen
            monkModeActive={monkModeActive}
            onRulesChanged={loadInitialData}
          />
        )}
        {currentTab === 'history' && <HistoryScreen />}
        {currentTab === 'settings' && (
          <SettingsScreen onOpenPermissions={() => setPermissionsGranted(false)} />
        )}
      </View>

      <View style={styles.tabBar}>
        <TabButton label="Dashboard" active={currentTab === 'dashboard'} onPress={() => setCurrentTab('dashboard')} />
        <TabButton label="Watchlist" active={currentTab === 'watchlist'} onPress={() => setCurrentTab('watchlist')} />
        <TabButton label="Rules" active={currentTab === 'rules'} onPress={() => setCurrentTab('rules')} />
        <TabButton label="History" active={currentTab === 'history'} onPress={() => setCurrentTab('history')} />
        <TabButton label="Settings" active={currentTab === 'settings'} onPress={() => setCurrentTab('settings')} />
      </View>

      <MonkModeConfirmModal
        visible={monkModalVisible}
        onClose={() => setMonkModalVisible(false)}
        onConfirm={handleActivateMonkMode}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

const TabButton: React.FC<{ label: string; active: boolean; onPress: () => void }> = ({
  label,
  active,
  onPress,
}) => (
  <TouchableOpacity style={[styles.tabItem, active && styles.activeTabItem]} onPress={onPress}>
    <Text style={[styles.tabLabel, active && styles.activeTabLabel]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
  },
  activeTabItem: {
    borderBottomWidth: 2,
    borderBottomColor: '#38BDF8',
  },
  tabLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
  activeTabLabel: {
    color: '#38BDF8',
    fontWeight: 'bold',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#EF4444',
    marginBottom: 8,
  },
  errorSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 16,
  },
  errorText: {
    fontSize: 13,
    color: '#CBD5E1',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  retryBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
