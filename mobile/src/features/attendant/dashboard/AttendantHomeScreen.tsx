import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { RoleHeader, StatCard, StatusBadge } from '../../../shared/components/UI';
import { callPhoneNumber, StudentStatusBadge } from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

export function AttendantHomeScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const { assignedTrip, students, summary, incidents, loading, refreshing, error, refresh } =
    useAttendant();

  const openSosCount = incidents.filter((i) => i.status === 'open').length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />
        }
      >
        <RoleHeader role="attendant" />

        {loading && !assignedTrip ? (
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : assignedTrip ? (
          <>
            <View style={[styles.tripCard, { borderColor: `${theme.accent}55` }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.kicker, { color: theme.accent }]}>
                  {assignedTrip.busCode} • {assignedTrip.routeCode}
                </Text>
                <StatusBadge label={assignedTrip.status.replace('_', ' ')} tone="warning" />
              </View>
              <Text style={styles.routeTitle}>{assignedTrip.routeName}</Text>
              <Text style={styles.subText}>Next Stop: {assignedTrip.nextStopName}</Text>
              <View style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={styles.subText}>
                  Driver: {assignedTrip.driverName || 'Unassigned'} • Start{' '}
                  {assignedTrip.scheduledStart}
                </Text>
                {assignedTrip.driverPhone ? (
                  <TouchableOpacity
                    style={styles.callChip}
                    onPress={() => callPhoneNumber(assignedTrip.driverPhone!)}
                  >
                    <Ionicons name="call" size={13} color={COLORS.success} />
                    <Text style={styles.callChipText}>Call Driver</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <Text style={styles.sectionTitle}>Attendance Progress</Text>
            <View style={styles.statsGrid}>
              <StatCard label="Expected" value={summary.total} accent={theme.accent} />
              <StatCard label="Boarded" value={summary.boarded} accent={COLORS.success} />
              <StatCard label="Dropped" value={summary.dropped} accent={COLORS.info} />
              <StatCard label="Pending" value={summary.pending} accent={COLORS.warning} />
              <StatCard label="Absent" value={summary.absent} accent={COLORS.danger} />
            </View>

            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionGrid}>
              <TouchableOpacity
                style={[styles.actionTile, { borderColor: `${COLORS.success}55` }]}
                onPress={() => navigation.navigate('Boarding')}
              >
                <Ionicons name="log-in-outline" size={22} color={COLORS.success} />
                <Text style={styles.actionTitle}>Boarding</Text>
                <Text style={styles.actionMeta}>{summary.pending} pending</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionTile, { borderColor: `${COLORS.info}55` }]}
                onPress={() => navigation.navigate('Deboarding')}
              >
                <Ionicons name="log-out-outline" size={22} color={COLORS.info} />
                <Text style={styles.actionTitle}>Deboarding</Text>
                <Text style={styles.actionMeta}>{summary.boarded} on bus</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionTile, { borderColor: `${theme.accent}55` }]}
                onPress={() => navigation.navigate('StudentList')}
              >
                <Ionicons name="people-outline" size={22} color={theme.accent} />
                <Text style={styles.actionTitle}>Student List</Text>
                <Text style={styles.actionMeta}>{summary.total} assigned</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionTile, { borderColor: `${COLORS.warning}55` }]}
                onPress={() => navigation.navigate('AttendanceSummary')}
              >
                <Ionicons name="stats-chart-outline" size={22} color={COLORS.warning} />
                <Text style={styles.actionTitle}>Summary</Text>
                <Text style={styles.actionMeta}>Stop breakdown</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionTile, { borderColor: `${COLORS.danger}55` }]}
                onPress={() => navigation.navigate('AbsentList')}
              >
                <Ionicons name="person-remove-outline" size={22} color={COLORS.danger} />
                <Text style={styles.actionTitle}>Absent List</Text>
                <Text style={styles.actionMeta}>{summary.absent} marked absent</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.actionTile,
                  { backgroundColor: COLORS.dangerBg, borderColor: `${COLORS.danger}88` },
                ]}
                onPress={() => navigation.navigate('SosEmergency')}
              >
                <Ionicons name="warning" size={22} color={COLORS.danger} />
                <Text style={[styles.actionTitle, { color: '#FCA5A5' }]}>SOS Alert</Text>
                <Text style={[styles.actionMeta, { color: '#FCA5A5' }]}>
                  {openSosCount > 0 ? `${openSosCount} open alert` : 'Emergency help'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Student Roster Preview</Text>
              <TouchableOpacity onPress={() => navigation.navigate('StudentList')}>
                <Text style={[styles.linkText, { color: theme.accent }]}>View All →</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.list}>
              {students.slice(0, 6).map((student) => (
                <TouchableOpacity
                  key={student.id}
                  style={styles.studentCard}
                  onPress={() =>
                    navigation.navigate('StudentDetails', { studentId: student.id })
                  }
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.studentName}>{student.fullName}</Text>
                      <Text style={styles.studentMeta}>
                        {student.gradeSection} • {student.stopName} ({student.stopTime})
                      </Text>
                    </View>
                    <StudentStatusBadge status={student.boardingStatus} />
                  </View>
                </TouchableOpacity>
              ))}
              {students.length === 0 ? (
                <View style={styles.studentCard}>
                  <Text style={styles.studentMeta}>
                    No students added to {assignedTrip.busCode} yet.
                  </Text>
                </View>
              ) : null}
            </View>
          </>
        ) : (
          <View style={styles.tripCard}>
            <Text style={styles.routeTitle}>No bus/trip assigned yet.</Text>
            <Text style={styles.subText}>
              Ask your school admin to assign you to a bus in Bus & Route Setup.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 32 },
  tripCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { fontSize: 12, fontWeight: '800' },
  routeTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800', marginTop: 6 },
  subText: { color: COLORS.textMuted, fontSize: 13, marginTop: 4 },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  callChipText: { color: '#6EE7B7', fontSize: 11, fontWeight: '700' },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 10,
  },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  actionTile: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  actionTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800', marginTop: 4 },
  actionMeta: { color: COLORS.textMuted, fontSize: 12 },
  linkText: { fontSize: 13, fontWeight: '700' },
  list: { gap: 10 },
  studentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  studentName: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  studentMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  errorBox: { backgroundColor: COLORS.dangerBg, borderRadius: 12, padding: 14 },
  errorText: { color: '#FCA5A5', fontSize: 13 },
});
