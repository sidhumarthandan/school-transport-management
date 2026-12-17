import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ChildSelectorBar,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../../theme/parentTheme';

type FilterType = 'all' | 'pickup' | 'dropoff';

export function AttendanceHistoryScreen() {
  const navigation = useNavigation();
  const { t, selectedChild, attendance } = useParent();
  const [filter, setFilter] = useState<FilterType>('all');

  const records = useMemo(() => {
    const childRecords = selectedChild
      ? attendance.filter((item) => item.childId === selectedChild.id)
      : attendance;
    if (filter === 'pickup') return childRecords.filter((r) => r.direction === 'Morning Pickup');
    if (filter === 'dropoff') return childRecords.filter((r) => r.direction === 'Afternoon Drop-off');
    return childRecords;
  }, [attendance, filter, selectedChild]);

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: t('filterAllTrips') },
    { key: 'pickup', label: t('filterPickup') },
    { key: 'dropoff', label: t('filterDropoff') },
  ];

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('attendanceTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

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
          </View>
        ))}
      </View>
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: PARENT_RADIUS.pill,
    backgroundColor: PARENT_COLORS.surface,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
  },
  filterPillActive: {
    backgroundColor: PARENT_COLORS.navy,
    borderColor: PARENT_COLORS.navy,
  },
  filterText: { fontSize: 13, fontWeight: '700', color: PARENT_COLORS.textSecondary },
  filterTextActive: { color: PARENT_COLORS.white },
  list: { gap: 12 },
  card: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  dateText: { fontSize: 13, fontWeight: '700', color: PARENT_COLORS.textMuted },
  directionText: { fontSize: 16, fontWeight: '800', color: PARENT_COLORS.navy },
  stopText: { fontSize: 13, color: PARENT_COLORS.textSecondary, marginTop: 2, marginBottom: 12 },
  statusGrid: { flexDirection: 'row', gap: 10 },
  statusBox: {
    flex: 1,
    backgroundColor: PARENT_COLORS.mutedSurface,
    borderRadius: PARENT_RADIUS.md,
    padding: 10,
  },
  statusLabel: { fontSize: 11, fontWeight: '700', color: PARENT_COLORS.textMuted },
  badgeSpacer: { marginTop: 6, marginBottom: 4 },
  timeText: { fontSize: 12, fontWeight: '700', color: PARENT_COLORS.text },
});
