import React from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { RoleHeader, StatCard, StatusBadge } from '../../../shared/components/UI';
import { useRoleHomeData } from '../../../shared/hooks/useRoleHomeData';

interface AttendantHomePayload {
  assignedTrip: {
    id: number;
    status: string;
    scheduledStart: string;
    nextStopName: string;
    routeCode: string;
    routeName: string;
    busCode: string;
    driverName: string;
    driverPhone: string;
  } | null;
  summary: {
    total: number;
    boarded: number;
    pending: number;
    dropped: number;
    absent: number;
  };
  students: {
    id: number;
    fullName: string;
    gradeSection: string;
    boardingStatus: 'pending' | 'boarded' | 'dropped' | 'absent';
    stopName: string;
    stopTime: string;
  }[];
}

export function AttendantHomeScreen() {
  const theme = ROLE_THEMES.attendant;
  const { data, loading, refreshing, error, refresh } =
    useRoleHomeData<AttendantHomePayload>('/api/home/attendant');

  const trip = data?.assignedTrip;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />}
      >
        <RoleHeader role="attendant" />

        {loading && !data ? (
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : trip && data ? (
          <>
            <View style={[styles.tripCard, { borderColor: `${theme.accent}55` }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.kicker, { color: theme.accent }]}>
                  {trip.busCode} • {trip.routeCode}
                </Text>
                <StatusBadge label={trip.status.replace('_', ' ')} tone="warning" />
              </View>
              <Text style={styles.routeTitle}>{trip.routeName}</Text>
              <Text style={styles.subText}>Next Stop: {trip.nextStopName}</Text>
              <Text style={styles.subText}>
                Driver: {trip.driverName} ({trip.driverPhone}) • Start {trip.scheduledStart}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Attendance Progress</Text>
            <View style={styles.statsGrid}>
              <StatCard label="Expected" value={data.summary.total} accent={theme.accent} />
              <StatCard label="Boarded" value={data.summary.boarded} accent={COLORS.success} />
              <StatCard label="Pending" value={data.summary.pending} accent={COLORS.warning} />
              <StatCard label="Dropped" value={data.summary.dropped} accent={COLORS.info} />
            </View>

            <Text style={styles.sectionTitle}>Stop-wise Student Roster</Text>
            <View style={styles.list}>
              {data.students.map((student) => (
                <View key={student.id} style={styles.studentCard}>
                  <View style={styles.rowBetween}>
                    <View>
                      <Text style={styles.studentName}>{student.fullName}</Text>
                      <Text style={styles.studentMeta}>
                        {student.gradeSection} • {student.stopName} ({student.stopTime})
                      </Text>
                    </View>
                    <StatusBadge
                      label={student.boardingStatus}
                      tone={
                        student.boardingStatus === 'boarded' || student.boardingStatus === 'dropped'
                          ? 'success'
                          : student.boardingStatus === 'absent'
                          ? 'danger'
                          : 'warning'
                      }
                    />
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.tripCard}>
            <Text style={styles.routeTitle}>No trip assigned right now.</Text>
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
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginTop: 6, marginBottom: 10 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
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
