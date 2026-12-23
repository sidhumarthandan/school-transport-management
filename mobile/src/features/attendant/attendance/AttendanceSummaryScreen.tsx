import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { AppButton, StatCard, StatusBadge } from '../../../shared/components/UI';
import { ScreenTopBar } from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

export function AttendanceSummaryScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const { assignedTrip, stops, students, summary, refreshing, refresh } = useAttendant();

  const accounted = summary.boarded + summary.dropped + summary.absent;
  const completionPct = summary.total > 0 ? Math.round((accounted / summary.total) * 100) : 0;

  const stopBreakdown = useMemo(() => {
    return stops.map((stop) => {
      const group = students.filter((s) => s.stopId === stop.id);
      return {
        stop,
        total: group.length,
        boarded: group.filter((s) => s.boardingStatus === 'boarded').length,
        dropped: group.filter((s) => s.boardingStatus === 'dropped').length,
        pending: group.filter((s) => s.boardingStatus === 'pending').length,
        absent: group.filter((s) => s.boardingStatus === 'absent').length,
      };
    });
  }, [stops, students]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />
        }
      >
        <ScreenTopBar
          title="Attendance Summary"
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${assignedTrip.routeCode} — ${assignedTrip.routeName}`
              : 'Trip attendance breakdown'
          }
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />

        <View style={[styles.progressCard, { borderColor: `${theme.accent}55` }]}>
          <View style={styles.rowBetween}>
            <Text style={styles.progressTitle}>Trip Verification Progress</Text>
            <StatusBadge
              label={`${completionPct}% Accounted`}
              tone={completionPct === 100 && summary.total > 0 ? 'success' : 'warning'}
            />
          </View>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                { width: `${completionPct}%`, backgroundColor: theme.accent },
              ]}
            />
          </View>
          <Text style={styles.barCaption}>
            {accounted} of {summary.total} expected students marked (boarded, dropped, or absent)
          </Text>
        </View>

        <View style={styles.statsGrid}>
          <StatCard label="Expected" value={summary.total} accent={theme.accent} />
          <StatCard label="Boarded" value={summary.boarded} accent={COLORS.success} />
          <StatCard label="Dropped" value={summary.dropped} accent={COLORS.info} />
          <StatCard label="Pending" value={summary.pending} accent={COLORS.warning} />
          <StatCard label="Absent" value={summary.absent} accent={COLORS.danger} />
        </View>

        <View style={styles.shortcutRow}>
          <View style={{ flex: 1 }}>
            <AppButton
              title="Boarding"
              color={COLORS.success}
              onPress={() => navigation.navigate('Boarding')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton
              title="Deboarding"
              color={COLORS.info}
              onPress={() => navigation.navigate('Deboarding')}
            />
          </View>
        </View>

        <View style={{ marginBottom: 18 }}>
          <AppButton
            title={`View Absent / Pending List (${summary.absent + summary.pending})`}
            color={COLORS.danger}
            variant="outline"
            onPress={() => navigation.navigate('AbsentList')}
          />
        </View>

        <Text style={styles.sectionTitle}>Stop-wise Breakdown</Text>
        <View style={styles.list}>
          {stopBreakdown.map((item) => (
            <View key={item.stop.id} style={styles.stopCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.stopName}>
                  #{item.stop.stopOrder} {item.stop.name}
                </Text>
                <Text style={styles.stopTime}>{item.stop.scheduledTime}</Text>
              </View>
              <View style={styles.stopCounts}>
                <Text style={styles.countText}>Total: {item.total}</Text>
                <Text style={[styles.countText, { color: '#6EE7B7' }]}>
                  Boarded: {item.boarded}
                </Text>
                <Text style={[styles.countText, { color: '#93C5FD' }]}>
                  Dropped: {item.dropped}
                </Text>
                <Text style={[styles.countText, { color: '#FCD34D' }]}>
                  Pending: {item.pending}
                </Text>
                <Text style={[styles.countText, { color: '#FCA5A5' }]}>
                  Absent: {item.absent}
                </Text>
              </View>
            </View>
          ))}
          {stopBreakdown.length === 0 ? (
            <View style={styles.stopCard}>
              <Text style={styles.barCaption}>No stops configured for this route.</Text>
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
  progressCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTitle: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  barTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
    overflow: 'hidden',
    marginTop: 12,
  },
  barFill: { height: '100%', borderRadius: 999 },
  barCaption: { color: COLORS.textMuted, fontSize: 12, marginTop: 8 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  shortcutRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', marginBottom: 10 },
  list: { gap: 10 },
  stopCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stopName: { color: COLORS.text, fontSize: 14, fontWeight: '800' },
  stopTime: { color: COLORS.textMuted, fontSize: 12 },
  stopCounts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  countText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
});
