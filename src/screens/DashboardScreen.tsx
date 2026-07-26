import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';

interface DashboardScreenProps {
  serviceRunning: boolean;
  monkModeActive: boolean;
  monkModeExpiresAt?: number;
  failClosedActive: boolean;
  activeRulesCount: number;
  watchedAppsCount: number;
  activeBlocksCount: number;
  onOpenMonkModal: () => void;
  onToggleFailClosed: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  serviceRunning,
  monkModeActive,
  monkModeExpiresAt,
  failClosedActive,
  activeRulesCount,
  watchedAppsCount,
  activeBlocksCount,
  onOpenMonkModal,
  onToggleFailClosed,
}) => {
  const getMonkRemainingText = () => {
    if (!monkModeActive || !monkModeExpiresAt) return 'Inactive';
    const remainingMs = Math.max(0, monkModeExpiresAt - Date.now());
    const hours = Math.floor(remainingMs / 3600000);
    const mins = Math.floor((remainingMs % 3600000) / 60000);
    return `${hours}h ${mins}m remaining`;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.headerTitle}>ENFORCEMENT DASHBOARD</Text>

      <View style={styles.statusGrid}>
        <View style={[styles.statusCard, serviceRunning ? styles.bgGreen : styles.bgRed]}>
          <Text style={styles.cardLabel}>Watchdog Status</Text>
          <Text style={styles.cardValue}>{serviceRunning ? 'ACTIVE' : 'STOPPED'}</Text>
        </View>

        <View style={[styles.statusCard, monkModeActive ? styles.bgRed : styles.bgDark]}>
          <Text style={styles.cardLabel}>Monk Mode</Text>
          <Text style={styles.cardValue}>{monkModeActive ? 'LOCKED' : 'OFF'}</Text>
          <Text style={styles.cardSub}>{getMonkRemainingText()}</Text>
        </View>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>System Metrics</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Watched Apps:</Text>
          <Text style={styles.rowVal}>{watchedAppsCount}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Active Rules:</Text>
          <Text style={styles.rowVal}>{activeRulesCount}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Current Active Blocks:</Text>
          <Text style={styles.rowVal}>{activeBlocksCount}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Fail-Closed Protection:</Text>
          <Text style={[styles.rowVal, failClosedActive ? styles.redText : styles.greenText]}>
            {failClosedActive ? 'FAIL-CLOSED ACTIVE' : 'Normal'}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionHeader}>Enforcement Actions</Text>

      <TouchableOpacity
        style={[styles.actionBtn, monkModeActive ? styles.disabledBtn : styles.monkBtn]}
        onPress={onOpenMonkModal}
        disabled={monkModeActive}
      >
        <Text style={styles.actionBtnText}>
          {monkModeActive ? '🔒 MONK MODE ACTIVE' : '🔒 ENGAGE MONK MODE'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.actionBtn, failClosedActive ? styles.greenBtn : styles.dangerBtn]}
        onPress={onToggleFailClosed}
      >
        <Text style={styles.actionBtnText}>
          {failClosedActive ? 'DISABLE FAIL-CLOSED' : 'TRIGGER FAIL-CLOSED OVERRIDE'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 16,
  },
  statusGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statusCard: {
    flex: 1,
    padding: 16,
    borderRadius: 10,
    marginRight: 8,
  },
  bgGreen: {
    backgroundColor: '#14532D',
  },
  bgRed: {
    backgroundColor: '#7F1D1D',
  },
  bgDark: {
    backgroundColor: '#1E293B',
  },
  cardLabel: {
    fontSize: 12,
    color: '#CBD5E1',
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  cardSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
  },
  infoCard: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 16,
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  rowLabel: {
    color: '#94A3B8',
    fontSize: 14,
  },
  rowVal: {
    color: '#F8FAFC',
    fontWeight: 'bold',
    fontSize: 14,
  },
  redText: {
    color: '#EF4444',
  },
  greenText: {
    color: '#22C55E',
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 12,
  },
  actionBtn: {
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  monkBtn: {
    backgroundColor: '#B91C1C',
  },
  dangerBtn: {
    backgroundColor: '#C2410C',
  },
  greenBtn: {
    backgroundColor: '#15803D',
  },
  disabledBtn: {
    backgroundColor: '#475569',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
