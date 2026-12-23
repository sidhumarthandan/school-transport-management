import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../../core/theme/colors';
import { AppButton, StatusBadge } from '../../../shared/components/UI';
import { callPhoneNumber, ScreenTopBar } from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

const QUICK_INCIDENTS = [
  'Emergency SOS Assistance Needed',
  'Bus Breakdown / Mechanical Issue',
  'Medical Emergency On Bus',
  'Student Missing / Unaccounted',
  'Route Blocked / Major Delay',
];

export function SosScreen() {
  const navigation = useNavigation<NavProp>();
  const {
    assignedTrip,
    incidents,
    emergencyPhone,
    refreshing,
    refresh,
    sendSos,
    resolveSos,
  } = useAttendant();

  const [selectedTitle, setSelectedTitle] = useState(QUICK_INCIDENTS[0]);
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSendSos = async (severity: 'sos' | 'high') => {
    try {
      setSending(true);
      setError(null);
      setFeedback(null);
      const msg = await sendSos({
        title: selectedTitle,
        description: notes.trim() || undefined,
        severity,
      });
      setNotes('');
      setFeedback(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send SOS alert');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.danger} />
        }
      >
        <ScreenTopBar
          title="SOS & Emergency"
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${assignedTrip.routeCode}`
              : 'Immediate transport control alert'
          }
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />

        {feedback ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{feedback}</Text>
          </View>
        ) : null}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.sosHero}>
          <TouchableOpacity
            disabled={sending}
            style={styles.sosButton}
            onPress={() => handleSendSos('sos')}
          >
            <Ionicons name="warning" size={34} color="#FFFFFF" />
            <Text style={styles.sosButtonTitle}>
              {sending ? 'SENDING SOS...' : 'TRIGGER EMERGENCY SOS'}
            </Text>
            <Text style={styles.sosButtonSub}>
              Alerts School Admin & Control Room immediately
            </Text>
          </TouchableOpacity>

          {emergencyPhone ? (
            <TouchableOpacity
              style={styles.callDeskBtn}
              onPress={() => callPhoneNumber(emergencyPhone)}
            >
              <Ionicons name="call" size={18} color={COLORS.success} />
              <Text style={styles.callDeskText}>
                Call School Emergency Desk ({emergencyPhone})
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Select Incident Type</Text>
          <View style={styles.presetList}>
            {QUICK_INCIDENTS.map((item) => {
              const active = selectedTitle === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setSelectedTitle(item)}
                >
                  <Text style={[styles.presetText, active && { color: COLORS.text }]}>{item}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Additional Details (optional)</Text>
          <TextInput
            style={styles.notesInput}
            placeholder="Location landmark, student name, or vehicle issue..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={3}
            value={notes}
            onChangeText={setNotes}
          />

          <View style={{ marginTop: 12 }}>
            <AppButton
              title="Send High-Priority Incident Report"
              color={COLORS.warning}
              loading={sending}
              onPress={() => handleSendSos('high')}
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Recent Alerts ({incidents.length})</Text>
        <View style={styles.list}>
          {incidents.map((item) => (
            <View key={item.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <StatusBadge
                  label={item.severity.toUpperCase()}
                  tone={item.severity === 'sos' ? 'danger' : 'warning'}
                />
                <StatusBadge
                  label={item.status}
                  tone={item.status === 'open' ? 'danger' : 'success'}
                />
              </View>
              <Text style={styles.incidentTitle}>{item.title}</Text>
              {item.description ? (
                <Text style={styles.incidentDesc}>{item.description}</Text>
              ) : null}
              <View style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={styles.incidentMeta}>
                  {item.busCode || 'Bus'} • By {item.reporterName}
                </Text>
                {item.status === 'open' ? (
                  <TouchableOpacity
                    style={styles.resolveBtn}
                    onPress={() => resolveSos(item.id)}
                  >
                    <Text style={styles.resolveBtnText}>Mark Resolved</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          ))}
          {incidents.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.incidentDesc}>No SOS or incident alerts reported.</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 32 },
  sosHero: { marginBottom: 14, gap: 10 },
  sosButton: {
    backgroundColor: COLORS.danger,
    borderRadius: 18,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sosButtonTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },
  sosButtonSub: { color: '#FEE2E2', fontSize: 12, fontWeight: '600' },
  callDeskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  callDeskText: { color: '#6EE7B7', fontSize: 13, fontWeight: '800' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginBottom: 10 },
  presetList: { gap: 8 },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  presetChipActive: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerBg,
  },
  presetText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '700' },
  notesInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    color: COLORS.text,
    fontSize: 13,
    minHeight: 78,
    textAlignVertical: 'top',
  },
  list: { gap: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  incidentTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800', marginTop: 8 },
  incidentDesc: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  incidentMeta: { color: COLORS.textMuted, fontSize: 11 },
  resolveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  resolveBtnText: { color: '#6EE7B7', fontSize: 11, fontWeight: '800' },
  successBanner: {
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  successText: { color: '#6EE7B7', fontSize: 13, fontWeight: '600' },
  errorBanner: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: `${COLORS.danger}55`,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: '#FCA5A5', fontSize: 13 },
});
