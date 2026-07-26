import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';

interface OnboardingScreenProps {
  onComplete: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.headerTitle}>PROJECT CRACKHEAD</Text>
      <Text style={styles.subtitle}>App Usage Watchdog & Enforcement Engine</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>How Enforcement Works</Text>
        <Text style={styles.cardBody}>
          Crackhead uses Android's native Accessibility Service to detect when monitored apps enter the foreground in real time. If a rule threshold is reached, it returns to the home screen and presents a hard native block overlay.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Honest Bypass Prevention Limits</Text>
        <Text style={styles.cardBody}>
          • <Text style={styles.bold}>Uninstall Protection:</Text> Device Admin activation disables simple 1-tap uninstalls. Disabling Device Admin in Settings remains a native OS right.
        </Text>
        <Text style={styles.cardBody}>
          • <Text style={styles.bold}>App Data Clear:</Text> Third-party apps cannot block Settings &gt; Clear Data/Cache. Crackhead logs integrity breaches when usage history reset gaps occur.
        </Text>
        <Text style={styles.cardBody}>
          • <Text style={styles.bold}>Fail-Closed Safety:</Text> If background monitoring drops or is tampered with, Crackhead defaults to locking watched targets until state integrity is verified.
        </Text>
      </View>

      <TouchableOpacity style={styles.continueButton} onPress={onComplete}>
        <Text style={styles.buttonText}>I Understand — Grant Permissions</Text>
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
    padding: 24,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#38BDF8',
    letterSpacing: 1.5,
    marginTop: 20,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 24,
  },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#38BDF8',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 8,
  },
  cardBody: {
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 20,
    marginBottom: 6,
  },
  bold: {
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  continueButton: {
    backgroundColor: '#0284C7',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginTop: 20,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
