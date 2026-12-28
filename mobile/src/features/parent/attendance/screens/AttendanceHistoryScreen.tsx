import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import {
  ChildSelectorBar,
  ParentEmptyState,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  fetchParentAttendance,
  selectAttendanceHistory,
  selectAttendanceMeta,
} from '../../store/slices/parentAttendanceSlice';
import { selectSelectedChild } from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';

type FilterType = 'all' | 'pickup' | 'dropoff';

export function AttendanceHistoryScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const attendance = useAppSelector(selectAttendanceHistory);
  const { loading, error } = useAppSelector(selectAttendanceMeta);
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [filter, setFilter] = useState<FilterType>('all');

  const refreshAttendance = useCallback(() => {
    void dispatch(fetchParentAttendance(undefined));
  }, [dispatch]);

  useEffect(() => {
    refreshAttendance();
  }, [refreshAttendance]);

  const records = useMemo(() => {
    const childRecords = selectedChild
      ? attendance.filter((item) => item.childId === selectedChild.id)
      : attendance;
    if (filter === 'pickup') return childRecords.filter((r) => r.direction === 'Morning Pickup');
    if (filter === 'dropoff') return childRecords.filter((r) => r.direction === 'Afternoon Drop-off');
    return childRecords;
  }, [attendance, filter, selectedChild]);

  const childStats = useMemo(() => {
    const completed = records.filter(
      (r) => r.boardingStatus === 'Boarded' || r.deboardingStatus === 'Dropped'
    ).length;
    const absent = records.filter((r) => r.boardingStatus === 'Absent').length;
    return {
      total: records.length,
      completed,
      absent,
    };
  }, [records]);

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: t('filterAllTrips') },
    { key: 'pickup', label: t('filterPickup') },
    { key: 'dropoff', label: t('filterDropoff') },
  ];

  return (
    <ParentScreenContainer refreshing={loading} onRefresh={refreshAttendance}>
      <ParentHeaderBar title={t('attendanceTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Summary Tiles */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryTile}>
          <Text style={styles.summaryValue}>{childStats.total}</Text>
          <Text style={styles.summaryLabel}>{t('attendanceSummaryTotal')}</Text>
        </View>
        <View style={styles.summaryTile}>
          <Text style={[styles.summaryValue, { color: colors.success }]}>
            {childStats.completed}
          </Text>
          <Text style={styles.summaryLabel}>{t('attendanceSummaryCompleted')}</Text>
        </View>
        <View style={styles.summaryTile}>
          <Text style={[styles.summaryValue, { color: colors.error }]}>
            {childStats.absent}
          </Text>
          <Text style={styles.summaryLabel}>{t('attendanceSummaryAbsent')}</Text>
        </View>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {filters.map((item) => {
          const active = filter === item.key;
          return (
            <TouchableOpacity
              key={item.key}
              onPress={() => setFilter(item.key)}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Per-Trip Attendance Cards */}
      <View style={styles.list}>
        {records.map((item) => (
          <View key={item.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.dateText}>{item.dateLabel}</Text>
              <ParentStatusBadge label={item.busCode} tone="navy" />
            </View>
            <Text style={styles.directionText}>{item.direction}</Text>
            <Text style={styles.stopText}>{item.stopName}</Text>

            <View style={styles.statusGrid}>
              <View style={styles.statusBox}>
                <Text style={styles.statusLabel}>{t('boardingLabel')}</Text>
                <View style={styles.badgeSpacer}>
                  <ParentStatusBadge
                    label={item.boardingStatus}
                    tone={
                      item.boardingStatus === 'Boarded'
                        ? 'success'
                        : item.boardingStatus === 'Absent'
                          ? 'error'
                          : 'warning'
                    }
                  />
                </View>
                <Text style={styles.timeText}>{item.boardingTime}</Text>
              </View>

              <View style={styles.statusBox}>
                <Text style={styles.statusLabel}>{t('deboardingLabel')}</Text>
                <View style={styles.badgeSpacer}>
                  <ParentStatusBadge
                    label={item.deboardingStatus}
                    tone={item.deboardingStatus === 'Dropped' ? 'success' : 'neutral'}
                  />
                </View>
                <Text style={styles.timeText}>{item.deboardingTime}</Text>
              </View>
            </View>

            {item.absentReason ? (
              <Text style={styles.reasonText}>Note: {item.absentReason}</Text>
            ) : null}
          </View>
        ))}

        {!loading && records.length === 0 ? (
          <ParentEmptyState
            icon="calendar-outline"
            title={t('attendanceNoRecordsTitle')}
            body={t('attendanceNoRecordsBody')}
            actionLabel={t('refreshCta')}
            onAction={refreshAttendance}
          />
        ) : null}
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    summaryRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    summaryTile: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 10,
      paddingHorizontal: 10,
      alignItems: 'center',
    },
    summaryValue: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.heading,
    },
    summaryLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textMuted,
      marginTop: 2,
      textAlign: 'center',
    },
    filterRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 14,
    },
    filterPill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: PARENT_RADIUS.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterPillActive: {
      backgroundColor: colors.amber,
      borderColor: colors.amber,
    },
    filterText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
    filterTextActive: { color: colors.amberOn },
    list: { gap: 12 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    dateText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
    directionText: { fontSize: 16, fontWeight: '800', color: colors.heading },
    stopText: { fontSize: 13, color: colors.textSecondary, marginTop: 2, marginBottom: 12 },
    statusGrid: { flexDirection: 'row', gap: 10 },
    statusBox: {
      flex: 1,
      backgroundColor: colors.mutedSurface,
      borderRadius: PARENT_RADIUS.md,
      padding: 10,
    },
    statusLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
    badgeSpacer: { marginTop: 6, marginBottom: 4 },
    timeText: { fontSize: 12, fontWeight: '700', color: colors.text },
    reasonText: {
      fontSize: 12,
      color: colors.error,
      fontWeight: '600',
      marginTop: 8,
    },
    errorText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.error,
      marginBottom: 10,
    },
  });
