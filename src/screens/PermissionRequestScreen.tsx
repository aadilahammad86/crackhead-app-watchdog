import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { NativeBridge, PermissionStatus } from '../bridge/NativeBridge';

interface PermissionRequestScreenProps {
  onAllPermissionsGranted: () => void;
}

export const PermissionRequestScreen: React.FC<PermissionRequestScreenProps> = ({
  onAllPermissionsGranted,
}) => {
  const [status, setStatus] = useState<PermissionStatus>({
    accessibility: false,
    usageStats: false,
    overlay: false,
    deviceAdmin: false,
    battery: false,
    notifications: false,
    serviceRunning: false,
  });

  const refreshPermissions = async () => {
    try {
      const res = await NativeBridge.checkPermissions();
      setStatus(res);
    } catch (e) {
      console.error('refreshPermissions error:', e);
    }
  };

  useEffect(() => {
    refreshPermissions();
    const interval = setInterval(refreshPermissions, 1500);
    return () => clearInterval(interval);
  }, []);

  const handleGrant = async (
    type: 'accessibility' | 'usageStats' | 'overlay' | 'deviceAdmin' | 'battery' | 'notifications'
  ) => {
    try {
      console.log('Opening permission settings for:', type);
      await NativeBridge.openPermissionSettings(type);
    } catch (err) {
      console.error('Error opening permission settings:', err);
    }
  };

  const handleStartProtection = async () => {
    if (!status.accessibility || !status.usageStats || !status.overlay || !status.notifications) {
      Alert.alert(
        'Required Permissions Missing',
        'Accessibility, Usage Access, Display Overlay, and Push Notifications permissions are required for enforcement.'
      );
      return;
    }

    await NativeBridge.startService();
    onAllPermissionsGranted();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>System Permissions Required</Text>
      <Text style={styles.description}>
        Tap any permission card below to open system settings and enable enforcement protection.
      </Text>

      <PermissionRow
        title="1. Accessibility Service"
        description="Required to detect active foreground apps in real time."
        isGranted={status.accessibility}
        onPress={() => handleGrant('accessibility')}
      />

      <PermissionRow
        title="2. Usage Access"
        description="Required for accurate daily usage time tracking."
        isGranted={status.usageStats}
        onPress={() => handleGrant('usageStats')}
      />

      <PermissionRow
        title="3. Display Over Other Apps"
        description="Required to render native block overlay screen."
        isGranted={status.overlay}
        onPress={() => handleGrant('overlay')}
      />

      <PermissionRow
        title="4. Push Notifications"
        description="Required to display live cooldown countdown timer notifications."
        isGranted={status.notifications}
        onPress={() => handleGrant('notifications')}
      />

      <PermissionRow
        title="5. Device Admin (Optional)"
        description="Prevents simple 1-tap app uninstalls while active."
        isGranted={status.deviceAdmin}
        onPress={() => handleGrant('deviceAdmin')}
      />

      <PermissionRow
        title="6. Battery Optimization Exclusion"
        description="Prevents OEM Android system from killing background watchdog."
        isGranted={status.battery}
        onPress={() => handleGrant('battery')}
      />

      <TouchableOpacity
        style={[
          styles.doneBtn,
          (!status.accessibility || !status.usageStats || !status.overlay || !status.notifications) &&
            styles.disabledDoneBtn,
        ]}
        onPress={handleStartProtection}
      >
        <Text style={styles.doneBtnText}>Activate Enforcement Watchdog</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const PermissionRow: React.FC<{
  title: string;
  description: string;
  isGranted: boolean;
  onPress: () => void;
}> = ({ title, description, isGranted, onPress }) => (
  <TouchableOpacity
    style={[styles.rowContainer, isGranted && styles.grantedRowContainer]}
    onPress={onPress}
    disabled={isGranted}
    activeOpacity={0.7}
  >
    <View style={styles.textContainer}>
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={styles.rowDesc}>{description}</Text>
    </View>
    <View style={[styles.grantBtn, isGranted && styles.grantedBtn]}>
      <Text style={styles.grantBtnText}>{isGranted ? 'GRANTED' : 'GRANT'}</Text>
    </View>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 20,
  },
  rowContainer: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 10,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  grantedRowContainer: {
    borderColor: '#166534',
    backgroundColor: '#0F291E',
  },
  textContainer: {
    flex: 1,
    marginRight: 10,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  rowDesc: {
    fontSize: 12,
    color: '#CBD5E1',
  },
  grantBtn: {
    backgroundColor: '#0284C7',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
  },
  grantedBtn: {
    backgroundColor: '#166534',
  },
  grantBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  doneBtn: {
    backgroundColor: '#16A34A',
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  disabledDoneBtn: {
    backgroundColor: '#334155',
    opacity: 0.7,
  },
  doneBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
