import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { StatusBadge } from '../../../shared/components/UI';
import { AppThemeColors, useAppPreferences } from '../../../store/appPreferencesStore';
import { callPhoneNumber } from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

const EMERGENCY_TYPES: {
  title: string;
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  severity: 'sos' | 'high';
}[] = [
  {
    title: 'Emergency SOS Assistance Needed',
    label: 'Immediate SOS',
    subtitle: 'Urgent help needed right now',
    icon: 'alert-circle',
    color: '#EF4444',
    severity: 'sos',
  },
  {
    title: 'Medical Emergency On Bus',
    label: 'Medical Emergency',
    subtitle: 'Student or staff needs medical care',
    icon: 'medkit',
    color: '#F43F5E',
    severity: 'sos',
  },
  {
    title: 'Student Missing / Unaccounted',
    label: 'Student Missing',
    subtitle: 'Student not found at stop or on bus',
    icon: 'person-remove',
    color: '#A855F7',
    severity: 'sos',
  },
  {
    title: 'Bus Breakdown / Mechanical Issue',
    label: 'Bus Breakdown',
    subtitle: 'Vehicle stopped or mechanical fault',
    icon: 'construct',
    color: '#F59E0B',
    severity: 'high',
  },
  {
    title: 'Route Blocked / Major Delay',
    label: 'Traffic / Route Blocked',
    subtitle: 'Heavy traffic or road closure',
    icon: 'time',
    color: '#3B82F6',
    severity: 'high',
  },
  {
    title: 'OTHER_CUSTOM',
    label: 'Other / Custom Issue',
    subtitle: 'Type your own emergency title',
    icon: 'create',
    color: '#64748B',
    severity: 'high',
  },
];

export function SosScreen() {
  const navigation = useNavigation<NavProp>();
  const { colors, language } = useAppPreferences();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isTa = language === 'ta';
  const {
    assignedTrip,
    incidents,
    emergencyPhone,
    emergencyContacts,
    refreshing,
    refresh,
    sendSos,
    resolveSos,
    deleteSos,
  } = useAttendant();

  const [activeTab, setActiveTab] = useState<'report' | 'history'>('report');
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | null>(null);
  const [callMenuOpen, setCallMenuOpen] = useState(false);
  const [selected, setSelected] = useState(EMERGENCY_TYPES[0]);
  const [customTitle, setCustomTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSendSos = async () => {
    const isCustom = selected.title === 'OTHER_CUSTOM';
    const finalTitle = isCustom ? customTitle.trim() : selected.title;
    if (isCustom && finalTitle.length < 3) {
      setError('Please enter a custom issue title (at least 3 characters).');
      return;
    }

    try {
      setSending(true);
      setError(null);
      setFeedback(null);
      const msg = await sendSos({
        title: finalTitle,
        description: notes.trim() || undefined,
        severity: selected.severity,
      });
      setCustomTitle('');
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
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 20}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.danger} />
        }
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroTitleRow}>
              {navigation.canGoBack() ? (
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                  <Ionicons name="arrow-back" size={20} color={colors.text} />
                </TouchableOpacity>
              ) : null}
              <View>
                <Text style={styles.heroTitle}>{isTa ? 'அவசர கட்டுப்பாடு' : 'Emergency Control'}</Text>
                <Text style={styles.heroSub}>
                  {assignedTrip
                    ? `${assignedTrip.busCode} • ${assignedTrip.routeCode}`
                    : isTa
                      ? 'பள்ளி போக்குவரத்து கட்டுப்பாடு'
                      : 'Direct line to School Transport'}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setCallMenuOpen(true)}
              style={styles.quickCallBtn}
            >
              <Ionicons name="call" size={18} color="#FFFFFF" />
              <Text style={styles.quickCallText}>{isTa ? 'அழை' : 'Call'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {feedback ? (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={styles.successText}>{feedback}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.segmentWrap}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('report')}
            style={[styles.segmentBtn, activeTab === 'report' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, activeTab === 'report' && styles.segmentTextActive]}>
              {isTa ? 'SOS அனுப்பு' : 'Report SOS'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setActiveTab('history')}
            style={[styles.segmentBtn, activeTab === 'history' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, activeTab === 'history' && styles.segmentTextActive]}>
              {isTa ? `வரலாறு (${incidents.length})` : `History (${incidents.length})`}
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'report' ? (
          <>
            <Text style={styles.stepLabel}>1. WHAT IS THE EMERGENCY?</Text>
        <View style={styles.listWrap}>
          {EMERGENCY_TYPES.map((item) => {
            const active = selected.title === item.title;
            return (
              <TouchableOpacity
                key={item.title}
                activeOpacity={0.8}
                onPress={() => setSelected(item)}
                style={[styles.typeRow, active && styles.typeRowActive]}
              >
                <View style={[styles.typeIconBox, { backgroundColor: `${item.color}20` }]}>
                  <Ionicons name={item.icon} size={20} color={item.color} />
                </View>
                <View style={styles.typeTextWrap}>
                  <Text style={[styles.typeTitle, active && styles.typeTitleActive]}>
                    {item.label}
                  </Text>
                  <Text style={styles.typeSub}>{item.subtitle}</Text>
                </View>
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={active ? colors.danger : colors.textMuted}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        {selected.title === 'OTHER_CUSTOM' ? (
          <TextInput
            value={customTitle}
            onChangeText={setCustomTitle}
            placeholder="Enter custom issue title (e.g. Flat tire)..."
            placeholderTextColor={colors.textMuted}
            style={[styles.noteInput, { minHeight: 46, marginBottom: 10 }]}
          />
        ) : null}

        <Text style={styles.stepLabel}>2. DETAILS / LANDMARK (OPTIONAL)</Text>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="e.g. Near Anna Nagar Roundtana, need backup bus..."
          placeholderTextColor={colors.textMuted}
          multiline
          style={styles.noteInput}
        />

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={sending}
          onPress={handleSendSos}
          style={[styles.sendBtn, sending && { opacity: 0.7 }]}
        >
          {sending ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="warning" size={20} color="#FFFFFF" />
              <Text style={styles.sendBtnText}>SEND SOS ALERT NOW</Text>
            </>
          )}
        </TouchableOpacity>
          </>
        ) : incidents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="shield-checkmark-outline" size={26} color={colors.textMuted} />
            <Text style={styles.emptyText}>No SOS alerts reported on this trip.</Text>
          </View>
        ) : (
          incidents.map((inc) => {
            const isOpen = inc.status === 'open';
            return (
              <TouchableOpacity
                key={inc.id}
                activeOpacity={0.8}
                onPress={() => setSelectedIncidentId(inc.id)}
                style={[
                  styles.incidentCard,
                  { borderLeftColor: isOpen ? colors.danger : colors.success },
                ]}
              >
                <View style={styles.incidentTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.incidentTitle} numberOfLines={1}>
                      {inc.title}
                    </Text>
                    <Text style={styles.incidentMeta}>
                      {inc.busCode || 'Bus'} • {new Date(inc.createdAt).toLocaleTimeString()}
                    </Text>
                  </View>
                  <StatusBadge
                    label={isOpen ? 'OPEN' : 'SOLVED'}
                    tone={isOpen ? 'danger' : 'success'}
                  />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
      </KeyboardAvoidingView>

      {(() => {
        const detail = incidents.find((i) => i.id === selectedIncidentId) || null;
        if (!detail) return null;
        const isOpen = detail.status === 'open';
        return (
          <Modal
            visible
            transparent
            animationType="fade"
            onRequestClose={() => setSelectedIncidentId(null)}
          >
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <View style={styles.modalHeader}>
                  <StatusBadge
                    label={isOpen ? 'OPEN' : 'SOLVED'}
                    tone={isOpen ? 'danger' : 'success'}
                  />
                  <TouchableOpacity onPress={() => setSelectedIncidentId(null)}>
                    <Ionicons name="close" size={22} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.modalTitle}>{detail.title}</Text>

                <View style={styles.modalInfoBox}>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Bus</Text>
                    <Text style={styles.modalValue}>
                      {detail.busCode || assignedTrip?.busCode || '-'}
                      {assignedTrip?.routeCode ? ` • ${assignedTrip.routeCode}` : ''}
                    </Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Reported By</Text>
                    <Text style={styles.modalValue}>{detail.reporterName || 'Staff'}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Time</Text>
                    <Text style={styles.modalValue}>
                      {new Date(detail.createdAt).toLocaleString()}
                    </Text>
                  </View>
                </View>

                <View style={styles.modalDescBox}>
                  <Text style={styles.modalLabel}>DRIVER DETAILS / LANDMARK</Text>
                  <Text style={styles.modalDesc}>
                    {detail.description || 'No landmark or details provided.'}
                  </Text>
                </View>

                {!isOpen ? (
                  <View style={[styles.modalDescBox, { marginTop: 10, borderColor: colors.success }]}>
                    <Text style={[styles.modalLabel, { color: colors.success }]}>
                      RESOLUTION NOTE
                    </Text>
                    <Text style={styles.modalDesc}>
                      {detail.resolutionNote || 'Resolved without note.'}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.modalActions}>
                  {isOpen ? (
                    <TouchableOpacity
                      style={styles.modalSolveBtn}
                      onPress={async () => {
                        await resolveSos(detail.id);
                      }}
                    >
                      <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                      <Text style={styles.modalBtnText}>Mark Solved</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={styles.modalDeleteBtn}
                    onPress={async () => {
                      await deleteSos(detail.id);
                      setSelectedIncidentId(null);
                    }}
                  >
                    <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.modalBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        );
      })()}
      <Modal
        visible={callMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCallMenuOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={[styles.modalHeader, { marginBottom: 4 }]}>
              <Text style={[styles.modalTitle, { marginBottom: 0 }]}>Emergency Call</Text>
              <TouchableOpacity onPress={() => setCallMenuOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 14 }}>
              Tap a service to dial immediately
            </Text>
            <View style={{ gap: 10 }}>
              {[
                ...(emergencyPhone
                  ? [{ key: 'school-control', label: 'School Control', number: emergencyPhone, icon: 'school' as const, color: colors.success }]
                  : []),
                ...(emergencyContacts || []).map((ec) => ({
                  key: `ec-${ec.id}`,
                  label: ec.label,
                  number: ec.phone,
                  icon: 'call' as const,
                  color: '#3B82F6',
                })),
              ].map((c) => (
                <TouchableOpacity
                  key={c.key}
                  activeOpacity={0.8}
                  onPress={() => {
                    setCallMenuOpen(false);
                    callPhoneNumber(c.number);
                  }}
                  style={styles.callOptionRow}
                >
                  <View style={[styles.typeIconBox, { backgroundColor: `${c.color}20` }]}>
                    <Ionicons name={c.icon} size={18} color={c.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.typeTitle}>{c.label}</Text>
                    <Text style={styles.typeSub}>{c.number}</Text>
                  </View>
                  <Ionicons name="call" size={18} color={colors.success} />
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setCallMenuOpen(false)}
              style={{
                marginTop: 14,
                paddingVertical: 12,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '700' }}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (COLORS: AppThemeColors) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 40 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  heroSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  quickCallBtn: {
    backgroundColor: COLORS.success,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickCallText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.successBg,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  successText: { color: COLORS.success, fontSize: 13, fontWeight: '600', flex: 1 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: { color: COLORS.danger, fontSize: 13, fontWeight: '600', flex: 1 },
  stepLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.textMuted,
    marginBottom: 10,
  },
  listWrap: { gap: 8, marginBottom: 18 },
  typeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
  },
  typeRowActive: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerBg,
  },
  typeIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTextWrap: { flex: 1 },
  typeTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  typeTitleActive: { color: COLORS.danger },
  typeSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  noteInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    minHeight: 76,
    textAlignVertical: 'top',
    color: COLORS.text,
    fontSize: 14,
    marginBottom: 16,
  },
  sendBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.danger,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { color: COLORS.textMuted, fontSize: 13 },
  incidentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
  },
  incidentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  incidentTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, flex: 1 },
  incidentDesc: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },
  incidentBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  incidentMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  modalInfoBox: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
    marginBottom: 12,
  },
  modalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  modalLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  modalValue: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  modalDescBox: {
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  modalDesc: { fontSize: 13, color: COLORS.text, lineHeight: 19 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  modalSolveBtn: {
    flex: 1,
    backgroundColor: COLORS.success,
    paddingVertical: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalDeleteBtn: {
    flex: 1,
    backgroundColor: COLORS.danger,
    paddingVertical: 12,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  callOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
});
