import React, { useMemo, useState } from 'react';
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
import { StatCard, StatusBadge } from '../../../shared/components/UI';
import {
  CallParentChip,
  ScreenTopBar,
  StatusBanner,
} from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import {
  AttendantStackParamList,
  AttendantStudent,
  AttendantTransportRequest,
  TransportRequestStatus,
} from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;
type FilterMode = 'all' | 'today' | 'leave' | 'pickup_change';

function getRequestStatusTone(
  status: TransportRequestStatus
): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'approved' || status === 'confirmed') return 'success';
  if (status === 'rejected' || status === 'cancelled') return 'danger';
  return 'warning';
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface RequestOutcome {
  isCompleted: boolean;
  chipLabel?: string;
  chipTone?: 'success' | 'info' | 'warning';
  note?: string;
  subNote?: string;
}

function getRequestOutcome(
  req: AttendantTransportRequest,
  student?: AttendantStudent
): RequestOutcome {
  if (!req.isToday || !student) {
    return { isCompleted: false };
  }

  if (req.type === 'pickup_change' && student.boardingStatus === 'dropped') {
    const droppedTime = formatTime(student.droppedAt);
    return {
      isCompleted: true,
      chipLabel: 'DROPPED',
      chipTone: 'info',
      note: `Dropped at ${req.temporaryStop || student.stopName}${
        droppedTime ? ` • ${droppedTime}` : ''
      }`,
      subNote: req.authorizedReceiver ? `Receiver: ${req.authorizedReceiver}` : undefined,
    };
  }

  if (req.type === 'leave') {
    if (student.boardingStatus === 'absent') {
      return {
        isCompleted: true,
        chipLabel: 'MARKED ABSENT',
        chipTone: 'success',
        note: "Handled — student marked absent in today's roster.",
      };
    }
    if (student.boardingStatus === 'boarded' || student.boardingStatus === 'dropped') {
      return {
        isCompleted: false,
        chipLabel: 'BOARDED',
        chipTone: 'warning',
        note:
          student.boardingStatus === 'boarded'
            ? 'Student boarded despite leave request.'
            : 'Student completed trip despite leave request.',
      };
    }
  }

  return { isCompleted: false };
}

export function AttendantRequestsScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const {
    assignedTrip,
    students,
    requests,
    requestsSummary,
    requestsLoading,
    refreshRequests,
    error,
  } = useAttendant();

  const [filter, setFilter] = useState<FilterMode>('all');

  const studentById = useMemo(() => {
    const map = new Map<number, AttendantStudent>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const enrichedRequests = useMemo(() => {
    return requests
      .map((req) => ({
        req,
        outcome: getRequestOutcome(req, studentById.get(req.studentId)),
      }))
      .sort((a, b) => Number(a.outcome.isCompleted) - Number(b.outcome.isCompleted));
  }, [requests, studentById]);

  const completedCount = useMemo(
    () => enrichedRequests.filter((item) => item.outcome.isCompleted).length,
    [enrichedRequests]
  );
  const activeTodayCount = useMemo(
    () =>
      enrichedRequests.filter((item) => item.req.isToday && !item.outcome.isCompleted).length,
    [enrichedRequests]
  );
  const activeCount = enrichedRequests.length - completedCount;

  const filteredRequests = useMemo(() => {
    return enrichedRequests.filter(({ req }) => {
      if (filter === 'today') return req.isToday;
      if (filter === 'leave') return req.type === 'leave';
      if (filter === 'pickup_change') return req.type === 'pickup_change';
      return true;
    });
  }, [enrichedRequests, filter]);

  const filterPills: { key: FilterMode; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: requestsSummary.total },
    { key: 'today', label: 'Today', count: requestsSummary.todayCount },
    { key: 'leave', label: 'Leave', count: requestsSummary.leaveCount },
    { key: 'pickup_change', label: 'Stop Change', count: requestsSummary.stopChangeCount },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={requestsLoading}
            onRefresh={refreshRequests}
            tintColor={theme.accent}
          />
        }
      >
        <ScreenTopBar
          title="Leave & Stop Changes"
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${activeCount} active • ${completedCount} completed`
              : 'Parent requests for assigned route'
          }
          onBack={() => navigation.goBack()}
        />

        {error ? <StatusBanner message={error} tone="danger" /> : null}

        <View style={styles.statsGrid}>
          <StatCard label="Active Today" value={activeTodayCount} accent={theme.accent} />
          <StatCard label="Leave" value={requestsSummary.leaveCount} accent={COLORS.warning} />
          <StatCard
            label="Stop Change"
            value={requestsSummary.stopChangeCount}
            accent={COLORS.info}
          />
          <StatCard label="Completed" value={completedCount} accent={COLORS.success} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          {filterPills.map((pill) => {
            const active = filter === pill.key;
            return (
              <TouchableOpacity
                key={pill.key}
                style={[
                  styles.pill,
                  active && {
                    borderColor: theme.accent,
                    backgroundColor: `${theme.accent}22`,
                  },
                ]}
                onPress={() => setFilter(pill.key)}
              >
                <Text style={[styles.pillText, active && { color: COLORS.text }]}>
                  {pill.label} ({pill.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {requestsLoading && requests.length === 0 ? (
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 32 }} />
        ) : (
          <View style={styles.list}>
            {filteredRequests.map(({ req, outcome }) => {
              const isLeave = req.type === 'leave';
              const dateRange =
                req.endDate && req.endDate !== req.startDate
                  ? `${req.startDate} → ${req.endDate}`
                  : req.startDate || req.effectiveDate;

              const leftBorderColor = outcome.isCompleted
                ? COLORS.success
                : isLeave
                ? COLORS.warning
                : COLORS.info;

              return (
                <View
                  key={req.id}
                  style={[
                    styles.card,
                    outcome.isCompleted && styles.completedCard,
                    {
                      borderLeftWidth: 3,
                      borderLeftColor: leftBorderColor,
                    },
                  ]}
                >
                  <TouchableOpacity
                    style={styles.rowBetween}
                    onPress={() =>
                      navigation.navigate('StudentDetails', { studentId: req.studentId })
                    }
                  >
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <View style={styles.titleRow}>
                        <Ionicons
                          name={
                            outcome.isCompleted
                              ? 'checkmark-circle'
                              : isLeave
                              ? 'calendar-outline'
                              : 'swap-horizontal-outline'
                          }
                          size={15}
                          color={leftBorderColor}
                        />
                        <Text style={styles.name}>{req.studentName}</Text>
                      </View>
                      <Text style={styles.meta}>
                        {req.gradeSection}
                        {req.stopName ? ` • ${req.stopName}` : ''}
                      </Text>
                    </View>
                    <View style={styles.badgeCol}>
                      {outcome.chipLabel ? (
                        <StatusBadge
                          label={outcome.chipLabel}
                          tone={outcome.chipTone || 'info'}
                        />
                      ) : (
                        <StatusBadge
                          label={req.status}
                          tone={getRequestStatusTone(req.status)}
                        />
                      )}
                      {req.isToday && !outcome.isCompleted ? (
                        <View style={styles.todayChip}>
                          <Text style={styles.todayChipText}>TODAY</Text>
                        </View>
                      ) : null}
                    </View>
                  </TouchableOpacity>

                  {outcome.note ? (
                    <View
                      style={[
                        styles.outcomeBox,
                        outcome.chipTone === 'warning'
                          ? styles.outcomeWarning
                          : outcome.chipTone === 'success'
                          ? styles.outcomeSuccess
                          : styles.outcomeInfo,
                      ]}
                    >
                      <Ionicons
                        name={
                          outcome.chipTone === 'warning'
                            ? 'alert-circle-outline'
                            : 'checkmark-done-outline'
                        }
                        size={15}
                        color={
                          outcome.chipTone === 'warning'
                            ? '#FCD34D'
                            : outcome.chipTone === 'success'
                            ? '#6EE7B7'
                            : '#93C5FD'
                        }
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.outcomeText,
                            {
                              color:
                                outcome.chipTone === 'warning'
                                  ? '#FCD34D'
                                  : outcome.chipTone === 'success'
                                  ? '#6EE7B7'
                                  : '#93C5FD',
                            },
                          ]}
                        >
                          {outcome.note}
                        </Text>
                        {outcome.subNote ? (
                          <Text style={styles.outcomeSub}>{outcome.subNote}</Text>
                        ) : null}
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.detailBox}>
                    <Text style={styles.detailLabel}>
                      {isLeave ? 'Leave Request' : 'Temporary Stop Change'} • {req.tripsAffected}
                    </Text>
                    <Text style={styles.detailValue}>Date: {dateRange}</Text>
                    {!isLeave && req.temporaryStop ? (
                      <Text style={styles.highlightInfo}>
                        Temp Stop: {req.temporaryStop}
                      </Text>
                    ) : null}
                    {!isLeave && req.authorizedReceiver ? (
                      <Text style={styles.highlightWarn}>
                        Receiver: {req.authorizedReceiver}
                      </Text>
                    ) : null}
                    <Text style={styles.meta}>Reason: {req.reason}</Text>
                    {req.adminRemarks ? (
                      <Text style={styles.meta}>Admin Note: {req.adminRemarks}</Text>
                    ) : null}
                  </View>

                  <View style={styles.footerRow}>
                    <CallParentChip
                      phone={req.parentPhone}
                      label={`Call ${req.parentName || 'Parent'}`}
                    />
                    <TouchableOpacity
                      style={styles.secondaryBtn}
                      onPress={() =>
                        navigation.navigate('StudentDetails', { studentId: req.studentId })
                      }
                    >
                      <Text style={styles.secondaryBtnText}>View Student</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}

            {filteredRequests.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.meta}>
                  No active leave or stop-change requests for this filter.
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 32 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  pillScroll: { marginBottom: 12 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    marginRight: 8,
  },
  pillText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  list: { gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  completedCard: {
    opacity: 0.82,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  badgeCol: { alignItems: 'flex-end', gap: 5 },
  todayChip: {
    backgroundColor: `${COLORS.warning}22`,
    borderWidth: 1,
    borderColor: `${COLORS.warning}66`,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  todayChipText: { color: '#FCD34D', fontSize: 10, fontWeight: '800' },
  outcomeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  outcomeInfo: {
    backgroundColor: COLORS.infoBg,
    borderColor: `${COLORS.info}55`,
  },
  outcomeSuccess: {
    backgroundColor: COLORS.successBg,
    borderColor: `${COLORS.success}55`,
  },
  outcomeWarning: {
    backgroundColor: COLORS.warningBg,
    borderColor: `${COLORS.warning}55`,
  },
  outcomeText: { fontSize: 12, fontWeight: '700' },
  outcomeSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  detailBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailLabel: { color: COLORS.text, fontSize: 12, fontWeight: '800' },
  detailValue: { color: COLORS.text, fontSize: 12, marginTop: 4 },
  highlightInfo: { color: '#93C5FD', fontSize: 12, fontWeight: '700', marginTop: 4 },
  highlightWarn: { color: '#FCD34D', fontSize: 12, fontWeight: '700', marginTop: 2 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  secondaryBtn: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
});
