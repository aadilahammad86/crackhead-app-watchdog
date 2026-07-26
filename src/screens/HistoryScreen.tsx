import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { BlockEvent } from '../rule-engine/types';
import { Repository } from '../db/repository';

export const HistoryScreen: React.FC = () => {
  const [events, setEvents] = useState<BlockEvent[]>([]);

  const loadHistory = async () => {
    const list = await Repository.getBlockEvents();
    // Sort descending by triggeredAt
    setEvents(list.sort((a, b) => b.triggeredAt - a.triggeredAt));
  };

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>ENFORCEMENT HISTORY</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadHistory}>
          <Text style={styles.refreshBtnText}>Refresh</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.subtext}>Logs of block events and tamper/integrity notices</Text>

      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.eventCard}>
            <View style={styles.row}>
              <Text style={styles.pkgText}>{item.packageName}</Text>
              <Text style={styles.timeText}>
                {new Date(item.triggeredAt).toLocaleTimeString()}
              </Text>
            </View>
            <Text style={styles.reasonText}>{item.reason}</Text>
            <Text style={styles.cooldownText}>
              Cooldown ends: {new Date(item.cooldownEndsAt).toLocaleTimeString()}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No block events logged yet.</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  subtext: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 16,
    marginTop: 4,
  },
  refreshBtn: {
    backgroundColor: '#334155',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  refreshBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  eventCard: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  pkgText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  timeText: {
    fontSize: 12,
    color: '#94A3B8',
  },
  reasonText: {
    fontSize: 13,
    color: '#CBD5E1',
    marginBottom: 4,
  },
  cooldownText: {
    fontSize: 11,
    color: '#38BDF8',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    color: '#64748B',
  },
});
