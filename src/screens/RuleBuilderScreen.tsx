import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { Rule, WatchedApp, TriggerLogic } from '../rule-engine/types';
import { Repository } from '../db/repository';

interface RuleBuilderScreenProps {
  monkModeActive: boolean;
  onRulesChanged: () => void;
}

export const RuleBuilderScreen: React.FC<RuleBuilderScreenProps> = ({
  monkModeActive,
  onRulesChanged,
}) => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [watchedApps, setWatchedApps] = useState<WatchedApp[]>([]);

  // Form state
  const [ruleName, setRuleName] = useState('');
  const [selectedPkgs, setSelectedPkgs] = useState<string[]>([]);
  const [logic, setLogic] = useState<TriggerLogic>('OR');
  const [continuousMinutes, setContinuousMinutes] = useState('30');
  const [dailyMinutes, setDailyMinutes] = useState('120');
  const [cooldownMinutes, setCooldownMinutes] = useState('60');

  const loadData = async () => {
    const rList = await Repository.getRules();
    const wList = await Repository.getWatchedApps();
    setRules(rList);
    setWatchedApps(wList);
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePkgSelection = (pkg: string) => {
    if (selectedPkgs.includes(pkg)) {
      setSelectedPkgs(selectedPkgs.filter((p) => p !== pkg));
    } else {
      setSelectedPkgs([...selectedPkgs, pkg]);
    }
  };

  const handleSaveRule = async () => {
    if (!ruleName.trim()) {
      Alert.alert('Validation Error', 'Rule name is required.');
      return;
    }
    if (selectedPkgs.length === 0) {
      Alert.alert('Validation Error', 'Select at least one app for this rule.');
      return;
    }

    const cLimit = parseInt(continuousMinutes, 10);
    const dLimit = parseInt(dailyMinutes, 10);
    const cdown = parseInt(cooldownMinutes, 10);

    const newRule: Rule = {
      id: `rule_${Date.now()}`,
      name: ruleName.trim(),
      appPackageNames: selectedPkgs,
      triggerLogic: logic,
      continuousLimitMs: isNaN(cLimit) || cLimit <= 0 ? undefined : cLimit * 60000,
      dailyLimitMs: isNaN(dLimit) || dLimit <= 0 ? undefined : dLimit * 60000,
      dailyResetTime: '00:00',
      enabled: true,
      cooldownDurationMs: isNaN(cdown) || cdown <= 0 ? 1800000 : cdown * 60000,
    };

    await Repository.saveRule(newRule);
    setRuleName('');
    setSelectedPkgs([]);
    await loadData();
    onRulesChanged();
  };

  const handleToggleRule = async (rule: Rule) => {
    if (monkModeActive && rule.enabled) {
      Alert.alert('Monk Mode Active', 'Cannot disable rules while Monk Mode is active.');
      return;
    }

    const updated = { ...rule, enabled: !rule.enabled };
    await Repository.saveRule(updated);
    await loadData();
    onRulesChanged();
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (monkModeActive) {
      Alert.alert('Monk Mode Active', 'Cannot delete rules while Monk Mode is active.');
      return;
    }

    await Repository.deleteRule(ruleId);
    await loadData();
    onRulesChanged();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.headerTitle}>RULE BUILDER</Text>
      <Text style={styles.subtext}>Configure AND / OR threshold rules for target apps</Text>

      <View style={styles.card}>
        <Text style={styles.cardHeader}>Create New Rule</Text>

        <TextInput
          style={styles.input}
          placeholder="Rule Name (e.g. Social Limits)"
          placeholderTextColor="#64748B"
          value={ruleName}
          onChangeText={setRuleName}
        />

        <Text style={styles.label}>Trigger Logic:</Text>
        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.logicBtn, logic === 'OR' && styles.selectedLogicBtn]}
            onPress={() => setLogic('OR')}
          >
            <Text style={styles.logicBtnText}>OR (Any App Breaches)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.logicBtn, logic === 'AND' && styles.selectedLogicBtn]}
            onPress={() => setLogic('AND')}
          >
            <Text style={styles.logicBtnText}>AND (All Apps Breach)</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Limits & Cooldown (Minutes):</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, styles.flexInput]}
            placeholder="Continuous Limit (m)"
            placeholderTextColor="#64748B"
            keyboardType="numeric"
            value={continuousMinutes}
            onChangeText={setContinuousMinutes}
          />
          <TextInput
            style={[styles.input, styles.flexInput]}
            placeholder="Daily Limit (m)"
            placeholderTextColor="#64748B"
            keyboardType="numeric"
            value={dailyMinutes}
            onChangeText={setDailyMinutes}
          />
          <TextInput
            style={[styles.input, styles.flexInput]}
            placeholder="Cooldown (m)"
            placeholderTextColor="#64748B"
            keyboardType="numeric"
            value={cooldownMinutes}
            onChangeText={setCooldownMinutes}
          />
        </View>

        <Text style={styles.label}>Apply to Watched Apps:</Text>
        <View style={styles.pkgChipContainer}>
          {watchedApps.map((app) => {
            const isSelected = selectedPkgs.includes(app.packageName);
            return (
              <TouchableOpacity
                key={app.packageName}
                style={[styles.chip, isSelected && styles.selectedChip]}
                onPress={() => togglePkgSelection(app.packageName)}
              >
                <Text style={[styles.chipText, isSelected && styles.selectedChipText]}>
                  {app.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveRule}>
          <Text style={styles.saveBtnText}>Save Rule</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionHeader}>Configured Rules</Text>
      {rules.map((rule) => (
        <View key={rule.id} style={styles.ruleCard}>
          <View style={styles.ruleInfo}>
            <Text style={styles.ruleName}>{rule.name} ({rule.triggerLogic})</Text>
            <Text style={styles.ruleDetails}>
              Cont: {rule.continuousLimitMs ? `${rule.continuousLimitMs / 60000}m` : 'None'} | Daily: {rule.dailyLimitMs ? `${rule.dailyLimitMs / 60000}m` : 'None'} | Cooldown: {rule.cooldownDurationMs / 60000}m
            </Text>
            <Text style={styles.rulePkgs}>Apps: {rule.appPackageNames.join(', ')}</Text>
          </View>
          <View style={styles.ruleActions}>
            <TouchableOpacity
              style={[styles.toggleBtn, rule.enabled ? styles.activeToggle : styles.disabledToggle]}
              onPress={() => handleToggleRule(rule)}
            >
              <Text style={styles.btnText}>{rule.enabled ? 'ACTIVE' : 'OFF'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => handleDeleteRule(rule.id)}
            >
              <Text style={styles.btnText}>DEL</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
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
    marginBottom: 4,
  },
  subtext: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
  },
  cardHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 6,
    color: '#F8FAFC',
    padding: 10,
    marginBottom: 10,
    fontSize: 14,
  },
  flexInput: {
    flex: 1,
    marginRight: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
    marginTop: 8,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  logicBtn: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    borderWidth: 1,
    padding: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginRight: 6,
  },
  selectedLogicBtn: {
    borderColor: '#0284C7',
    backgroundColor: '#0369A1',
  },
  logicBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  pkgChipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  chip: {
    backgroundColor: '#0F172A',
    borderColor: '#334155',
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 16,
    marginRight: 6,
    marginBottom: 6,
  },
  selectedChip: {
    borderColor: '#38BDF8',
    backgroundColor: '#0284C7',
  },
  chipText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  selectedChipText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  saveBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  ruleCard: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 14,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
  },
  ruleInfo: {
    flex: 1,
  },
  ruleName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  ruleDetails: {
    fontSize: 12,
    color: '#38BDF8',
    marginTop: 2,
  },
  rulePkgs: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  ruleActions: {
    flexDirection: 'row',
  },
  toggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 4,
    marginRight: 6,
  },
  activeToggle: {
    backgroundColor: '#166534',
  },
  disabledToggle: {
    backgroundColor: '#475569',
  },
  deleteBtn: {
    backgroundColor: '#991B1B',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 4,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
});
