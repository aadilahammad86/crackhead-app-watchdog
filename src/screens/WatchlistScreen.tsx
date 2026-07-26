import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { WatchedApp } from '../rule-engine/types';
import { Repository } from '../db/repository';
import { NativeBridge, InstalledApp } from '../bridge/NativeBridge';

interface WatchlistScreenProps {
  monkModeActive: boolean;
  onWatchlistChanged: () => void;
}

export const WatchlistScreen: React.FC<WatchlistScreenProps> = ({
  monkModeActive,
  onWatchlistChanged,
}) => {
  const [watchedApps, setWatchedApps] = useState<WatchedApp[]>([]);
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [loadingInstalled, setLoadingInstalled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPackages, setSelectedPackages] = useState<Set<string>>(new Set());

  const loadWatchlist = async () => {
    const list = await Repository.getWatchedApps();
    setWatchedApps(list);
  };

  useEffect(() => {
    loadWatchlist();
  }, []);

  const openAppPickerModal = async () => {
    setModalVisible(true);
    setLoadingInstalled(true);
    try {
      const apps = await NativeBridge.getInstalledApps();
      apps.sort((a, b) => a.label.localeCompare(b.label));
      setInstalledApps(apps);

      // Pre-select apps already in watchlist
      const currentPkgSet = new Set(watchedApps.map((a) => a.packageName));
      setSelectedPackages(currentPkgSet);
    } catch (err) {
      console.error('Failed to load installed apps:', err);
    } finally {
      setLoadingInstalled(false);
    }
  };

  const toggleAppSelection = (pkg: string) => {
    setSelectedPackages((prev) => {
      const next = new Set(prev);
      if (next.has(pkg)) {
        next.delete(pkg);
      } else {
        next.add(pkg);
      }
      return next;
    });
  };

  const handleSaveSelectedApps = async () => {
    try {
      const currentPkgSet = new Set(watchedApps.map((a) => a.packageName));

      // Add newly selected apps
      for (const app of installedApps) {
        if (selectedPackages.has(app.packageName) && !currentPkgSet.has(app.packageName)) {
          await Repository.addWatchedApp({
            packageName: app.packageName,
            label: app.label,
            addedAt: Date.now(),
          });
        }
      }

      // Remove unselected apps if not monk mode locked
      if (!monkModeActive) {
        for (const watched of watchedApps) {
          if (!selectedPackages.has(watched.packageName)) {
            await Repository.removeWatchedApp(watched.packageName);
          }
        }
      }

      setModalVisible(false);
      await loadWatchlist();
      onWatchlistChanged();
    } catch (err) {
      console.error('Failed to save selected apps:', err);
    }
  };

  const handleRemoveApp = async (pkg: string) => {
    if (monkModeActive) {
      Alert.alert(
        'Monk Mode Active',
        'Cannot remove watched apps while Monk Mode is active.'
      );
      return;
    }

    await Repository.removeWatchedApp(pkg);
    await loadWatchlist();
    onWatchlistChanged();
  };

  const filteredInstalledApps = installedApps.filter(
    (app) =>
      app.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      app.packageName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>WATCHLISTED APPS</Text>
      <Text style={styles.subtext}>Apps monitored for continuous and daily usage rules</Text>

      <TouchableOpacity
        style={[styles.selectAppsBtn, monkModeActive && styles.disabledBtn]}
        onPress={openAppPickerModal}
        disabled={monkModeActive}
      >
        <Text style={styles.selectAppsBtnText}>+ Select Installed Apps for Watchlist</Text>
      </TouchableOpacity>

      <FlatList
        data={watchedApps}
        keyExtractor={(item) => item.packageName}
        renderItem={({ item }) => (
          <View style={styles.appRow}>
            <View style={styles.appInfo}>
              <Text style={styles.appLabel}>{item.label}</Text>
              <Text style={styles.appPkg}>{item.packageName}</Text>
            </View>
            <TouchableOpacity
              style={[styles.removeBtn, monkModeActive && styles.disabledBtn]}
              onPress={() => handleRemoveApp(item.packageName)}
              disabled={monkModeActive}
            >
              <Text style={styles.removeBtnText}>Remove</Text>
            </TouchableOpacity>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No apps in watchlist.</Text>
            <Text style={styles.emptySubtext}>Tap "+ Select Installed Apps" above to select apps to monitor.</Text>
          </View>
        }
      />

      {/* Installed Apps Multi-Select Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent={false}>
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Select Installed Apps</Text>
          <Text style={styles.modalSubtext}>
            Check the apps you want to add to your Watchlist for rule monitoring.
          </Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Search installed apps by name or package..."
            placeholderTextColor="#64748B"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          {loadingInstalled ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#38BDF8" />
              <Text style={styles.loadingText}>Loading Installed Apps...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredInstalledApps}
              keyExtractor={(item) => item.packageName}
              renderItem={({ item }) => {
                const isSelected = selectedPackages.has(item.packageName);
                return (
                  <TouchableOpacity
                    style={[styles.pickerRow, isSelected && styles.selectedPickerRow]}
                    onPress={() => toggleAppSelection(item.packageName)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.checkbox}>
                      {isSelected && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <View style={styles.appInfo}>
                      <Text style={styles.pickerAppLabel}>{item.label}</Text>
                      <Text style={styles.appPkg}>{item.packageName}</Text>
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}

          <View style={styles.modalFooter}>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSelectedApps}>
              <Text style={styles.saveBtnText}>
                Save Selected ({selectedPackages.size})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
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
  selectAppsBtn: {
    backgroundColor: '#0284C7',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 16,
  },
  selectAppsBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
  appRow: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 14,
    borderRadius: 8,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  appInfo: {
    flex: 1,
  },
  appLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  appPkg: {
    fontSize: 12,
    color: '#94A3B8',
  },
  removeBtn: {
    backgroundColor: '#991B1B',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  disabledBtn: {
    backgroundColor: '#475569',
  },
  removeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  emptySubtext: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 4,
    marginTop: 10,
  },
  modalSubtext: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 16,
  },
  searchInput: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 8,
    color: '#F8FAFC',
    padding: 12,
    marginBottom: 16,
    fontSize: 14,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94A3B8',
    marginTop: 12,
  },
  pickerRow: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    alignItems: 'center',
  },
  selectedPickerRow: {
    backgroundColor: '#0F291E',
    borderColor: '#166534',
    borderWidth: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#38BDF8',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmark: {
    color: '#38BDF8',
    fontWeight: 'bold',
    fontSize: 16,
  },
  pickerAppLabel: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  modalFooter: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#CBD5E1',
    fontWeight: 'bold',
  },
  saveBtn: {
    flex: 2,
    backgroundColor: '#16A34A',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
});
