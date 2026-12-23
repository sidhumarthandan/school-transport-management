import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import {
  callPhoneNumber,
  ScreenTopBar,
  StudentStatusBadge,
} from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

export function AbsentListScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const { assignedTrip, students, mutatingId, refreshing, refresh, markStudentStatus } =
    useAttendant();

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const absentStudents = useMemo(
    () => students.filter((s) => s.boardingStatus === 'absent'),
    [students]
  );

  const notBoardedStudents = useMemo(
    () => students.filter((s) => s.boardingStatus === 'pending'),
    [students]
  );

  const handleStatusChange = async (
    studentId: number,
    status: 'absent' | 'boarded' | 'pending',
    reason?: string
  ) => {
    try {
      setError(null);
      setMessage(null);
      await markStudentStatus(studentId, status, reason);
      setMessage(`Updated student status to ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status');
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />
        }
      >
        <ScreenTopBar
          title="Absent & Not Boarded"
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${absentStudents.length} absent / ${notBoardedStudents.length} pending`
              : 'Track absent students'
          }
          onBack={() => navigation.goBack()}
        />

        {message ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{message}</Text>
          </View>
        ) : null}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Marked Absent ({absentStudents.length})</Text>
        <View style={styles.list}>
          {absentStudents.map((student) => {
            const busy = mutatingId === student.id;
            return (
              <View key={student.id} style={styles.card}>
                <TouchableOpacity
                  style={styles.rowBetween}
                  onPress={() => navigation.navigate('StudentDetails', { studentId: student.id })}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.name}>{student.fullName}</Text>
                    <Text style={styles.meta}>
                      {student.gradeSection} • {student.stopName} ({student.stopTime})
                    </Text>
                    {student.absentReason ? (
                      <Text style={styles.reasonText}>Reason: {student.absentReason}</Text>
                    ) : null}
                  </View>
                  <StudentStatusBadge status={student.boardingStatus} />
                </TouchableOpacity>

                <View style={styles.footerRow}>
                  {student.parentPhone ? (
                    <TouchableOpacity
                      style={styles.callChip}
                      onPress={() => callPhoneNumber(student.parentPhone)}
                    >
                      <Ionicons name="call" size={14} color={COLORS.success} />
                      <Text style={styles.callChipText}>
                        Call {student.parentName || 'Parent'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    disabled={busy}
                    style={styles.actionChip}
                    onPress={() => handleStatusChange(student.id, 'boarded')}
                  >
                    <Text style={styles.actionChipText}>Boarded Late</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {absentStudents.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>No students marked absent.</Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
          Not Yet Boarded ({notBoardedStudents.length})
        </Text>
        <View style={styles.list}>
          {notBoardedStudents.map((student) => {
            const busy = mutatingId === student.id;
            return (
              <View key={student.id} style={styles.card}>
                <TouchableOpacity
                  style={styles.rowBetween}
                  onPress={() => navigation.navigate('StudentDetails', { studentId: student.id })}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.name}>{student.fullName}</Text>
                    <Text style={styles.meta}>
                      {student.gradeSection} • #{student.stopOrder} {student.stopName} (
                      {student.stopTime})
                    </Text>
                  </View>
                  <StudentStatusBadge status={student.boardingStatus} />
                </TouchableOpacity>

                <View style={styles.footerRow}>
                  {student.parentPhone ? (
                    <TouchableOpacity
                      style={styles.callChip}
                      onPress={() => callPhoneNumber(student.parentPhone)}
                    >
                      <Ionicons name="call" size={14} color={COLORS.success} />
                      <Text style={styles.callChipText}>Call Parent</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    disabled={busy}
                    style={[
                      styles.actionChip,
                      {
                        backgroundColor: COLORS.dangerBg,
                        borderColor: `${COLORS.danger}66`,
                      },
                    ]}
                    onPress={() =>
                      handleStatusChange(student.id, 'absent', 'Did not board at scheduled stop')
                    }
                  >
                    <Text style={[styles.actionChipText, { color: '#FCA5A5' }]}>
                      Mark Absent
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {notBoardedStudents.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>All expected students are accounted for.</Text>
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
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  list: { gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  reasonText: { color: '#FCA5A5', fontSize: 12, marginTop: 4, fontWeight: '600' },
  footerRow: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  callChipText: { color: '#6EE7B7', fontSize: 12, fontWeight: '700' },
  actionChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionChipText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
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
