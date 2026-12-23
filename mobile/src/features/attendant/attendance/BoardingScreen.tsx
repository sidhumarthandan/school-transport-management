import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { AppButton } from '../../../shared/components/UI';
import { ScreenTopBar, StudentStatusBadge } from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

export function BoardingScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const {
    assignedTrip,
    stops,
    students,
    summary,
    mutatingId,
    refreshing,
    refresh,
    markStudentStatus,
    boardAllAtStop,
  } = useAttendant();

  const [selectedStopId, setSelectedStopId] = useState<number | 'all'>('all');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleStudents = useMemo(() => {
    const byStop =
      selectedStopId === 'all' ? students : students.filter((s) => s.stopId === selectedStopId);
    // Show pending & absent first, then already boarded
    return [...byStop].sort((a, b) => {
      const rank = (st: string) => (st === 'pending' ? 0 : st === 'absent' ? 1 : 2);
      return rank(a.boardingStatus) - rank(b.boardingStatus);
    });
  }, [students, selectedStopId]);

  const pendingAtSelectedStop = useMemo(() => {
    if (selectedStopId === 'all') return 0;
    return students.filter((s) => s.stopId === selectedStopId && s.boardingStatus === 'pending')
      .length;
  }, [students, selectedStopId]);

  const handleBulkBoard = async () => {
    if (selectedStopId === 'all') return;
    try {
      setBulkBusy(true);
      setError(null);
      const msg = await boardAllAtStop(selectedStopId);
      setMessage(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to board stop students');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleMark = async (studentId: number, status: 'boarded' | 'absent') => {
    try {
      setError(null);
      setMessage(null);
      await markStudentStatus(
        studentId,
        status,
        status === 'absent' ? 'Not at stop during boarding' : undefined
      );
      setMessage(status === 'boarded' ? 'Student marked boarded.' : 'Student marked absent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update boarding status');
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
          title="Boarding Verification"
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${summary.boarded} boarded / ${summary.pending} pending`
              : 'Stop-by-stop boarding'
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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          <TouchableOpacity
            style={[
              styles.pill,
              selectedStopId === 'all' && {
                borderColor: theme.accent,
                backgroundColor: `${theme.accent}22`,
              },
            ]}
            onPress={() => setSelectedStopId('all')}
          >
            <Text style={[styles.pillText, selectedStopId === 'all' && { color: COLORS.text }]}>
              All Stops
            </Text>
          </TouchableOpacity>
          {stops.map((st) => (
            <TouchableOpacity
              key={st.id}
              style={[
                styles.pill,
                selectedStopId === st.id && {
                  borderColor: theme.accent,
                  backgroundColor: `${theme.accent}22`,
                },
              ]}
              onPress={() => setSelectedStopId(st.id)}
            >
              <Text style={[styles.pillText, selectedStopId === st.id && { color: COLORS.text }]}>
                #{st.stopOrder} {st.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {selectedStopId !== 'all' && pendingAtSelectedStop > 0 ? (
          <View style={{ marginBottom: 14 }}>
            <AppButton
              title={`Board All Pending at Stop (${pendingAtSelectedStop})`}
              color={COLORS.success}
              loading={bulkBusy}
              onPress={handleBulkBoard}
            />
          </View>
        ) : null}

        <View style={styles.list}>
          {visibleStudents.map((student) => {
            const busy = mutatingId === student.id;
            const alreadyBoarded =
              student.boardingStatus === 'boarded' || student.boardingStatus === 'dropped';

            return (
              <View key={student.id} style={styles.card}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('StudentDetails', { studentId: student.id })}
                  style={styles.rowBetween}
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

                {!alreadyBoarded ? (
                  <View style={styles.btnRow}>
                    <TouchableOpacity
                      disabled={busy}
                      style={[styles.smallBtn, { backgroundColor: COLORS.success }]}
                      onPress={() => handleMark(student.id, 'boarded')}
                    >
                      <Text style={styles.smallBtnText}>Board</Text>
                    </TouchableOpacity>
                    {student.boardingStatus !== 'absent' ? (
                      <TouchableOpacity
                        disabled={busy}
                        style={[
                          styles.smallBtn,
                          {
                            backgroundColor: COLORS.dangerBg,
                            borderWidth: 1,
                            borderColor: `${COLORS.danger}66`,
                          },
                        ]}
                        onPress={() => handleMark(student.id, 'absent')}
                      >
                        <Text style={[styles.smallBtnText, { color: '#FCA5A5' }]}>Mark Absent</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
          {visibleStudents.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>No students at this stop.</Text>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  smallBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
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
