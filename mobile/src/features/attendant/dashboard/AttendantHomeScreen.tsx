import React, { useMemo } from 'react';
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
import { RoleHeader, StatusBadge } from '../../../shared/components/UI';
import {
  callPhoneNumber,
  isRequestCompletedToday,
  isRequestForTripType,
  StatusBanner,
  StudentStatusBadge,
} from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

function getTripTone(status: string): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'in_progress') return 'success';
  if (status === 'delayed') return 'danger';
  if (status === 'completed') return 'info';
  return 'warning';
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function AttendantHomeScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const {
    tripType,
    switchTripType,
    assignedTrip,
    students,
    summary,
    incidents,
    requests,
    requestsSummary,
    loading,
    refreshing,
    error,
    refresh,
  } = useAttendant();

  const openSosCount = incidents.filter((i) => i.status === 'open').length;
  const accounted = summary.boarded + summary.dropped + summary.absent;
  const completionPct =
    summary.total > 0 ? Math.round((accounted / summary.total) * 100) : 0;

  const boardedPct = summary.total > 0 ? (summary.boarded / summary.total) * 100 : 0;
  const droppedPct = summary.total > 0 ? (summary.dropped / summary.total) * 100 : 0;
  const absentPct = summary.total > 0 ? (summary.absent / summary.total) * 100 : 0;

  const { activeTodayCount, activeLeaveCount, activeStopCount, todayRequestTypeByStudent } =
    useMemo(() => {
      const studentById = new Map(students.map((s) => [s.id, s]));
      const typeMap = new Map<number, 'leave' | 'pickup_change'>();
      let activeTotal = 0;
      let leaves = 0;
      let stops = 0;

      for (const req of requests) {
        if (!req.isToday) continue;
        if (!isRequestForTripType(req.tripsAffected, tripType)) continue;
        const student = studentById.get(req.studentId);
        if (isRequestCompletedToday(req, student)) continue;

        activeTotal += 1;
        if (req.type === 'leave') leaves += 1;
        else if (req.type === 'pickup_change') stops += 1;

        if (req.status === 'approved' || req.status === 'confirmed') {
          typeMap.set(req.studentId, req.type);
        }
      }

      return {
        activeTodayCount: activeTotal,
        activeLeaveCount: leaves,
        activeStopCount: stops,
        todayRequestTypeByStudent: typeMap,
      };
    }, [requests, students, tripType]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={theme.accent}
          />
        }
      >
        <RoleHeader role="attendant" />

        {loading && !assignedTrip ? (
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 48 }} />
        ) : error ? (
          <StatusBanner message={error} tone="danger" />
        ) : assignedTrip ? (
          <>
            {/* Trip Session Switcher */}
            <View style={styles.sessionBar}>
              <TouchableOpacity
                style={[
                  styles.sessionBtn,
                  tripType === 'morning_pickup' && {
                    backgroundColor: `${theme.accent}26`,
                    borderColor: theme.accent,
                  },
                ]}
                onPress={() => void switchTripType('morning_pickup')}
              >
                <Ionicons
                  name="sunny-outline"
                  size={15}
                  color={tripType === 'morning_pickup' ? theme.accent : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.sessionBtnText,
                    tripType === 'morning_pickup' && { color: COLORS.text },
                  ]}
                >
                  Morning Pickup
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.sessionBtn,
                  tripType === 'afternoon_drop' && {
                    backgroundColor: `${COLORS.info}26`,
                    borderColor: COLORS.info,
                  },
                ]}
                onPress={() => void switchTripType('afternoon_drop')}
              >
                <Ionicons
                  name="partly-sunny-outline"
                  size={15}
                  color={tripType === 'afternoon_drop' ? '#93C5FD' : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.sessionBtnText,
                    tripType === 'afternoon_drop' && { color: COLORS.text },
                  ]}
                >
                  Afternoon Drop
                </Text>
              </TouchableOpacity>
            </View>

            {/* Hero Active Trip Card */}
            <View style={[styles.tripCard, { borderColor: `${theme.accent}55` }]}>
              <View style={styles.rowBetween}>
                <View style={[styles.busBadge, { backgroundColor: `${theme.accent}22` }]}>
                  <Ionicons name="bus" size={14} color={theme.accent} />
                  <Text style={[styles.kicker, { color: theme.accent }]}>
                    {assignedTrip.busCode} • {assignedTrip.routeCode}
                  </Text>
                </View>
                <StatusBadge
                  label={assignedTrip.status.replace('_', ' ')}
                  tone={getTripTone(assignedTrip.status)}
                />
              </View>

              <Text style={styles.routeTitle}>{assignedTrip.routeName}</Text>

              <View style={styles.nextStopRow}>
                <View style={styles.nextStopLeft}>
                  <Ionicons name="location-outline" size={15} color={theme.accent} />
                  <Text style={styles.nextStopText} numberOfLines={1}>
                    Next: <Text style={styles.nextStopBold}>{assignedTrip.nextStopName}</Text>
                  </Text>
                </View>
                <View style={styles.timePill}>
                  <Ionicons name="time-outline" size={12} color={COLORS.textMuted} />
                  <Text style={styles.timeText}>{assignedTrip.scheduledStart}</Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.rowBetween}>
                <View style={styles.driverRow}>
                  <View style={styles.driverAvatar}>
                    <Ionicons name="person" size={13} color={COLORS.textMuted} />
                  </View>
                  <View>
                    <Text style={styles.driverLabel}>Assigned Driver</Text>
                    <Text style={styles.driverName}>
                      {assignedTrip.driverName || 'Unassigned'}
                    </Text>
                  </View>
                </View>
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

            {/* Today's Leave & Stop-Change Alert Banner */}
            {activeTodayCount > 0 ? (
              <TouchableOpacity
                style={styles.alertBanner}
                onPress={() => navigation.navigate('Requests')}
              >
                <View style={styles.alertIconWrap}>
                  <Ionicons name="swap-horizontal" size={16} color={COLORS.info} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertTitle}>
                    {activeTodayCount} Active Request
                    {activeTodayCount > 1 ? 's' : ''} Today
                  </Text>
                  <Text style={styles.alertSub}>
                    {activeLeaveCount} leave • {activeStopCount} stop change — tap to review
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            ) : null}

            {/* Attendance Progress Card */}
            <View style={styles.progressCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardHeading}>Attendance Progress</Text>
                <StatusBadge
                  label={`${completionPct}% Done`}
                  tone={completionPct === 100 && summary.total > 0 ? 'success' : 'warning'}
                />
              </View>

              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barSegment,
                    { width: `${boardedPct}%`, backgroundColor: COLORS.success },
                  ]}
                />
                <View
                  style={[
                    styles.barSegment,
                    { width: `${droppedPct}%`, backgroundColor: COLORS.info },
                  ]}
                />
                <View
                  style={[
                    styles.barSegment,
                    { width: `${absentPct}%`, backgroundColor: COLORS.danger },
                  ]}
                />
              </View>

              <View style={styles.kpiRow}>
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiValue, { color: theme.accent }]}>{summary.total}</Text>
                  <Text style={styles.kpiLabel}>Total</Text>
                </View>
                <View style={styles.kpiDivider} />
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiValue, { color: COLORS.success }]}>
                    {summary.boarded}
                  </Text>
                  <Text style={styles.kpiLabel}>Boarded</Text>
                </View>
                <View style={styles.kpiDivider} />
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiValue, { color: COLORS.info }]}>{summary.dropped}</Text>
                  <Text style={styles.kpiLabel}>Dropped</Text>
                </View>
                <View style={styles.kpiDivider} />
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiValue, { color: COLORS.warning }]}>
                    {summary.pending}
                  </Text>
                  <Text style={styles.kpiLabel}>Pending</Text>
                </View>
                <View style={styles.kpiDivider} />
                <View style={styles.kpiCell}>
                  <Text style={[styles.kpiValue, { color: COLORS.danger }]}>{summary.absent}</Text>
                  <Text style={styles.kpiLabel}>Absent</Text>
                </View>
              </View>
            </View>

            {/* Quick Actions (Symmetric 2x3 Grid + Full-width SOS Bar) */}
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionGrid}>
              <TouchableOpacity
                style={styles.actionTile}
                onPress={() => navigation.navigate('Boarding')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: COLORS.successBg }]}>
                  <Ionicons name="log-in-outline" size={20} color={COLORS.success} />
                </View>
                <Text style={styles.actionTitle}>Boarding</Text>
                <Text style={styles.actionMeta}>{summary.pending} pending</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionTile}
                onPress={() => navigation.navigate('Deboarding')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: COLORS.infoBg }]}>
                  <Ionicons name="log-out-outline" size={20} color={COLORS.info} />
                </View>
                <Text style={styles.actionTitle}>Deboarding</Text>
                <Text style={styles.actionMeta}>{summary.boarded} on bus</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionTile}
                onPress={() => navigation.navigate('Requests')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: COLORS.infoBg }]}>
                  <Ionicons name="swap-horizontal-outline" size={20} color={COLORS.info} />
                </View>
                <Text style={styles.actionTitle}>Leave & Stop</Text>
                <Text style={styles.actionMeta}>
                  {activeTodayCount > 0
                    ? `${activeTodayCount} active today`
                    : `${requestsSummary.total} requests`}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionTile}
                onPress={() => navigation.navigate('StudentList')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: `${theme.accent}22` }]}>
                  <Ionicons name="people-outline" size={20} color={theme.accent} />
                </View>
                <Text style={styles.actionTitle}>Student List</Text>
                <Text style={styles.actionMeta}>{summary.total} assigned</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionTile}
                onPress={() => navigation.navigate('AttendanceSummary')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: COLORS.warningBg }]}>
                  <Ionicons name="stats-chart-outline" size={20} color={COLORS.warning} />
                </View>
                <Text style={styles.actionTitle}>Summary</Text>
                <Text style={styles.actionMeta}>Stop breakdown</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionTile}
                onPress={() => navigation.navigate('AbsentList')}
              >
                <View style={[styles.actionIconBox, { backgroundColor: COLORS.dangerBg }]}>
                  <Ionicons name="person-remove-outline" size={20} color={COLORS.danger} />
                </View>
                <Text style={styles.actionTitle}>Absent List</Text>
                <Text style={styles.actionMeta}>{summary.absent} marked absent</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.sosBar}
              onPress={() => navigation.navigate('SosEmergency')}
            >
              <View style={styles.sosIconCircle}>
                <Ionicons name="warning" size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sosTitle}>Emergency SOS Alert</Text>
                <Text style={styles.sosSub}>
                  {openSosCount > 0
                    ? `${openSosCount} active alert${openSosCount > 1 ? 's' : ''} — tap to view`
                    : 'Notify school admin & control room immediately'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#FCA5A5" />
            </TouchableOpacity>

            {/* Student Roster Preview */}
            <View style={styles.rosterHeader}>
              <Text style={[styles.sectionTitle, { marginBottom: 0, marginTop: 0 }]}>
                Student Roster Preview
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('StudentList')}>
                <Text style={[styles.linkText, { color: theme.accent }]}>View All →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.list}>
              {students.slice(0, 6).map((student) => {
                const reqType = todayRequestTypeByStudent.get(student.id);
                return (
                  <TouchableOpacity
                    key={student.id}
                    style={styles.studentCard}
                    onPress={() =>
                      navigation.navigate('StudentDetails', { studentId: student.id })
                    }
                  >
                    <View style={styles.avatar}>
                      <Text style={[styles.avatarText, { color: theme.accent }]}>
                        {getInitials(student.fullName)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <View style={styles.nameRow}>
                        <Text style={styles.studentName} numberOfLines={1}>
                          {student.fullName}
                        </Text>
                        {reqType ? (
                          <View
                            style={[
                              styles.miniTag,
                              {
                                backgroundColor:
                                  reqType === 'leave' ? COLORS.warningBg : COLORS.infoBg,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniTagText,
                                {
                                  color: reqType === 'leave' ? '#FCD34D' : '#93C5FD',
                                },
                              ]}
                            >
                              {reqType === 'leave' ? 'LEAVE' : 'TEMP STOP'}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.studentMeta} numberOfLines={1}>
                        {student.gradeSection} • {student.stopName} ({student.stopTime})
                      </Text>
                    </View>
                    <StudentStatusBadge status={student.boardingStatus} />
                  </TouchableOpacity>
                );
              })}

              {students.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Ionicons name="people-outline" size={24} color={COLORS.textMuted} />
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  sessionBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  sessionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  sessionBtnText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },

  tripCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  busBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kicker: { fontSize: 12, fontWeight: '800' },
  routeTitle: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 10 },
  subText: { color: COLORS.textMuted, fontSize: 13, marginTop: 4 },
  nextStopRow: {
    marginTop: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nextStopLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  nextStopText: { color: COLORS.textMuted, fontSize: 12, flex: 1 },
  nextStopBold: { color: COLORS.text, fontWeight: '700' },
  timePill: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timeText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 12 },
  driverRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  driverAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  driverLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: '600' },
  driverName: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  callChipText: { color: '#6EE7B7', fontSize: 11, fontWeight: '700' },

  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.infoBg,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: `${COLORS.info}55`,
    marginBottom: 14,
  },
  alertIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: `${COLORS.info}22`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertTitle: { color: COLORS.text, fontSize: 13, fontWeight: '800' },
  alertSub: { color: '#93C5FD', fontSize: 11, marginTop: 2 },

  progressCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  cardHeading: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  barTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
    flexDirection: 'row',
    marginTop: 12,
    marginBottom: 14,
  },
  barSegment: { height: '100%' },
  kpiRow: { flexDirection: 'row', alignItems: 'center' },
  kpiCell: { flex: 1, alignItems: 'center' },
  kpiDivider: { width: 1, height: 26, backgroundColor: COLORS.border },
  kpiValue: { fontSize: 17, fontWeight: '800' },
  kpiLabel: { color: COLORS.textMuted, fontSize: 10, fontWeight: '600', marginTop: 2 },

  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
    marginBottom: 10,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  actionTile: {
    width: '48.3%',
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionTitle: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  actionMeta: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },

  sosBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 15,
    padding: 13,
    borderWidth: 1,
    borderColor: `${COLORS.danger}88`,
    marginBottom: 18,
  },
  sosIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTitle: { color: '#FCA5A5', fontSize: 14, fontWeight: '800' },
  sosSub: { color: '#FCA5A5', fontSize: 11, opacity: 0.85, marginTop: 2 },

  rosterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  linkText: { fontSize: 13, fontWeight: '700' },
  list: { gap: 10 },
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '800' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  studentName: { color: COLORS.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  miniTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  miniTagText: { fontSize: 9, fontWeight: '800' },
  studentMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 6,
  },
});
