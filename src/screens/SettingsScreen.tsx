import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, ScrollView, Alert } from 'react-native';
import { NativeBridge } from '../bridge/NativeBridge';

interface SettingsScreenProps {
  onOpenPermissions: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onOpenPermissions }) => {
  const [deadManSwitchEnabled, setDeadManSwitchEnabled] = useState(true);
  const [safetyOverrideEnabled, setSafetyOverrideEnabled] = useState(false);

  const handleToggleDeadMan = (val: boolean) => {
    setDeadManSwitchEnabled(val);
  };

  const handleToggleSafetyOverride = (val: boolean) => {
    if (val) {
      Alert.alert(
        'Emergency Safety Override',
        'Safety override allows emergency unlock with strict safety bounds under extreme conditions.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Enable', onPress: () => setSafetyOverrideEnabled(true) },
        ]
      );
    } else {
      setSafetyOverrideEnabled(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.headerTitle}>SETTINGS & SAFETY</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Watchdog Health & Protection</Text>

        <View style={styles.row}>
          <View style={styles.textWrap}>
            <Text style={styles.rowTitle}>Dead-Man's Switch Heartbeat</Text>
            <Text style={styles.rowSub}>Periodic health check to detect OEM service kills.</Text>
          </View>
          <Switch
            value={deadManSwitchEnabled}
            onValueChange={handleToggleDeadMan}
            trackColor={{ false: '#334155', true: '#0284C7' }}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.textWrap}>
            <Text style={styles.rowTitle}>Emergency Safety Override</Text>
            <Text style={styles.rowSub}>Enables emergency unlock mechanism with safety logging.</Text>
          </View>
          <Switch
            value={safetyOverrideEnabled}
            onValueChange={handleToggleSafetyOverride}
            trackColor={{ false: '#334155', true: '#B91C1C' }}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>System Permissions</Text>
        <TouchableOpacity style={styles.actionBtn} onPress={onOpenPermissions}>
          <Text style={styles.actionBtnText}>Re-check System Permissions</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>About Project Crackhead</Text>
        <Text style={styles.aboutText}>
          Version 1.0.0 (Bare React Native + Native Kotlin Enforcement Bridge)
          {'\n'}Offline-first local SQLite DB via Drizzle ORM.
        </Text>
      </View>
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
  section: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  textWrap: {
    flex: 1,
    marginRight: 10,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  rowSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  actionBtn: {
    backgroundColor: '#0284C7',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  aboutText: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 18,
  },
});
