import React, { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AppButton } from '../../../shared/components/UI';
import { AppThemeColors, useAppPreferences } from '../../../store/appPreferencesStore';
import {
  callPhoneNumber,
  ScreenTopBar,
  StudentStatusBadge,
} from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList, BoardingStatus } from '../types/attendant.types';

type Props = NativeStackScreenProps<AttendantStackParamList, 'StudentDetails'>;

export function StudentDetailsScreen({ route, navigation }: Props) {
  const { colors, language } = useAppPreferences();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isTa = language === 'ta';
  const { students, assignedTrip, mutatingId, markStudentStatus } = useAttendant();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const student = students.find((s) => s.id === route.params.studentId);

  if (!student) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.container}>
          <ScreenTopBar title={isTa ? 'மாணவர் விவரம்' : 'Student Details'} onBack={() => navigation.goBack()} />
          <View style={styles.card}>
            <Text style={styles.mutedText}>
              {isTa ? 'மாணவர் தகவல் கிடைக்கவில்லை.' : 'Student record not found.'}
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const busy = mutatingId === student.id;

  const updateStatus = async (status: BoardingStatus, reason?: string) => {
    try {
      setActionError(null);
      setFeedback(null);
      await markStudentStatus(student.id, status, reason);
      setFeedback(`Updated status to ${status.toUpperCase()}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update status');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <ScreenTopBar
          title="Student Details"
          subtitle={assignedTrip ? `${assignedTrip.busCode} • ${assignedTrip.routeCode}` : undefined}
          onBack={() => navigation.goBack()}
        />

        <View style={[styles.heroCard, { borderColor: `${colors.amber}55` }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={styles.studentName}>{student.fullName}</Text>
              <Text style={styles.grade}>{student.gradeSection}</Text>
            </View>
            <StudentStatusBadge status={student.boardingStatus} />
          </View>
          {student.absentReason ? (
            <Text style={styles.absentNote}>Absent Reason: {student.absentReason}</Text>
          ) : null}
        </View>

        {feedback ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{feedback}</Text>
          </View>
        ) : null}

        {actionError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{actionError}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Parent / Guardian Contact Info</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Guardian Name</Text>
            <Text style={styles.infoValue}>{student.parentName || 'Not provided'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Phone Number</Text>
            <Text style={styles.infoValue}>{student.parentPhone || 'Not provided'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{student.parentEmail || 'Not provided'}</Text>
          </View>

          <View style={styles.contactActions}>
            {student.parentPhone ? (
              <TouchableOpacity
                style={[styles.contactBtn, { backgroundColor: colors.successBg, borderColor: `${colors.success}66` }]}
                onPress={() => callPhoneNumber(student.parentPhone)}
              >
                <Ionicons name="call" size={16} color={colors.success} />
                <Text style={[styles.contactBtnText, { color: '#6EE7B7' }]}>Call Parent</Text>
              </TouchableOpacity>
            ) : null}

            {student.parentEmail ? (
              <TouchableOpacity
                style={[styles.contactBtn, { backgroundColor: colors.infoBg, borderColor: `${colors.info}66` }]}
                onPress={() => Linking.openURL(`mailto:${student.parentEmail}`).catch(() => {})}
              >
                <Ionicons name="mail" size={16} color={colors.info} />
                <Text style={[styles.contactBtnText, { color: '#93C5FD' }]}>Email Parent</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Route & Stop Allocation</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Bus Number</Text>
            <Text style={styles.infoValue}>
              {assignedTrip ? `${assignedTrip.busCode} (${assignedTrip.registrationNumber})` : '—'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Route</Text>
            <Text style={styles.infoValue}>
              {assignedTrip ? `${assignedTrip.routeCode} — ${assignedTrip.routeName}` : '—'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Assigned Stop</Text>
            <Text style={styles.infoValue}>
              Stop #{student.stopOrder} • {student.stopName}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Scheduled Time</Text>
            <Text style={styles.infoValue}>{student.stopTime}</Text>
          </View>
        </View>

        {!route.params.readOnly ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Quick Attendance Actions</Text>
          <View style={{ gap: 10 }}>
            <AppButton
              title={isTa ? 'ஏறியதாக குறி' : 'Mark Boarded'}
              color={colors.success}
              loading={busy}
              onPress={() => updateStatus('boarded')}
            />
            <AppButton
              title={isTa ? 'இறங்கியதாக குறி' : 'Mark Deboarded (Dropped)'}
              color={colors.info}
              loading={busy}
              onPress={() => updateStatus('dropped')}
            />
            <AppButton
              title={isTa ? 'விடுப்பு என குறி' : 'Mark Absent'}
              color={colors.danger}
              variant="outline"
              loading={busy}
              onPress={() => updateStatus('absent', 'Marked absent from student details')}
            />
            {student.boardingStatus !== 'pending' ? (
              <AppButton
                title={isTa ? 'காத்திருப்புக்கு மாற்று' : 'Reset to Pending'}
                color={colors.warning}
                variant="outline"
                loading={busy}
                onPress={() => updateStatus('pending')}
              />
            ) : null}
          </View>
        </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (COLORS: AppThemeColors) =>
  StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 32 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  studentName: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  grade: { color: COLORS.textMuted, fontSize: 13, marginTop: 4 },
  absentNote: { color: '#FCA5A5', fontSize: 12, marginTop: 8, fontWeight: '600' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginBottom: 12 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  infoLabel: { color: COLORS.textMuted, fontSize: 13 },
  infoValue: { color: COLORS.text, fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  contactActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
  },
  contactBtnText: { fontSize: 13, fontWeight: '800' },
  mutedText: { color: COLORS.textMuted, fontSize: 13 },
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
