import React, { useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';

interface MonkModeConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (durationHours: number) => void;
}

export const MonkModeConfirmModal: React.FC<MonkModeConfirmModalProps> = ({
  visible,
  onClose,
  onConfirm,
}) => {
  const [selectedHours, setSelectedHours] = useState<number>(24);

  const handleActivate = () => {
    Alert.alert(
      'Activate Monk Mode?',
      `Rules CANNOT be disabled, deleted, or bypassed for the next ${selectedHours} hours. This action is irreversible.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'ACTIVATE MONK MODE',
          style: 'destructive',
          onPress: () => {
            onConfirm(selectedHours);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>🔒 MONK MODE CONFIRMATION</Text>
          <Text style={styles.warningText}>
            Warning: Entering Monk Mode locks all rules in place. You will NOT be able to turn off or edit rules until the duration completes.
          </Text>

          <Text style={styles.label}>Select Duration:</Text>
          <View style={styles.buttonRow}>
            {[12, 24, 48, 72].map((hours) => (
              <TouchableOpacity
                key={hours}
                style={[
                  styles.optionButton,
                  selectedHours === hours && styles.selectedOptionButton,
                ]}
                onPress={() => setSelectedHours(hours)}
              >
                <Text
                  style={[
                    styles.optionText,
                    selectedHours === hours && styles.selectedOptionText,
                  ]}
                >
                  {hours}h
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmBtn} onPress={handleActivate}>
              <Text style={styles.confirmBtnText}>Lock Down</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  container: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#EF4444',
    marginBottom: 12,
    textAlign: 'center',
  },
  warningText: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 20,
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  optionButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#475569',
    backgroundColor: '#0F172A',
  },
  selectedOptionButton: {
    borderColor: '#EF4444',
    backgroundColor: '#991B1B',
  },
  optionText: {
    color: '#94A3B8',
    fontWeight: 'bold',
  },
  selectedOptionText: {
    color: '#FFFFFF',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelBtn: {
    padding: 12,
    flex: 1,
    marginRight: 8,
    backgroundColor: '#334155',
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  confirmBtn: {
    padding: 12,
    flex: 1,
    marginLeft: 8,
    backgroundColor: '#DC2626',
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
