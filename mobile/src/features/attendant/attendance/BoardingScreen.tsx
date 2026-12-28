import React, { useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { AppButton } from '../../../shared/components/UI';
import {
  BannerTone,
  CallParentChip,
  isRequestForTripType,
  ScreenTopBar,
  StatusBanner,
  StudentStatusBadge,
} from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

export function BoardingScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const {
    tripType,
    assignedTrip,
    stops,
    students,
    summary,
    requests,
    mutatingId,
    refreshing,
    refresh,
    markStudentStatus,
    boardAllAtStop,
    boardAllPending,
  } = useAttendant();

  const isMorning = tripType === 'morning_pickup';

  const todayRequestsByStudent = useMemo(() => {
    const map = new Map<number, typeof requests>();
    for (const req of requests) {
      if (
        !req.isToday ||
        !isRequestForTripType(req.tripsAffected, tripType) ||
        (req.status !== 'approved' && req.status !== 'confirmed')
      ) {
        continue;
      }
      const list = map.get(req.studentId) || [];
      list.push(req);
      map.set(req.studentId, list);
    }
    return map;
  }, [requests, tripType]);

  const [selectedStopId, setSelectedStopId] = useState<number | 'all'>('all');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; tone: BannerTone } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleStudents = useMemo(() => {
    const byStop =
      selectedStopId === 'all' ? students : students.filter((s) => s.stopId === selectedStopId);
    // Show pending first, then boarded/dropped, then absent last
    return [...byStop].sort((a, b) => {
      const rank = (st: string) => (st === 'pending' ? 0 : st === 'absent' ? 2 : 1);
      return rank(a.boardingStatus) - rank(b.boardingStatus);
    });
  }, [students, selectedStopId]);

  const pendingAtSelectedStop = useMemo(() => {
    if (selectedStopId === 'all') return 0;
    return students.filter((s) => s.stopId === selectedStopId && s.boardingStatus === 'pending')
      .length;
  }, [students, selectedStopId]);

  const handleBulkBoard = async () => {
    try {
      setBulkBusy(true);
      setError(null);
      const msg =
        selectedStopId === 'all'
          ? await boardAllPending()
          : await boardAllAtStop(selectedStopId);
      setFeedback({ message: msg, tone: 'success' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to board students');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleMark = async (studentId: number, status: 'boarded' | 'absent') => {
    try {
      setError(null);
      setFeedback(null);
      await markStudentStatus(
        studentId,
        status,
        status === 'absent' ? 'Not at stop during boarding' : undefined
      );
      setFeedback(
        status === 'boarded'
          ? { message: 'Student marked boarded.', tone: 'success' }
          : { message: 'Student marked absent.', tone: 'warning' }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update boarding status');
    }
  };

  const confirmLateBoard = (studentId: number, fullName: string) => {
    Alert.alert(
      'Board Absent Student?',
      `${fullName} is currently marked absent. Mark as boarded now?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Boarded Late', onPress: () => void handleMark(studentId, 'boarded') },
      ]
    );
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
          title={isMorning ? 'Morning Boarding' : 'School Boarding'}
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${summary.boarded} boarded • ${summary.pending} pending • ${summary.absent} absent`
              : 'Stop-by-stop boarding'
          }
          onBack={() => navigation.goBack()}
        />

        {feedback ? <StatusBanner message={feedback.message} tone={feedback.tone} /> : null}
        {error ? <StatusBanner message={error} tone="danger" /> : null}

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
        ) : !isMorning && selectedStopId === 'all' && summary.pending > 0 ? (
          <View style={{ marginBottom: 14 }}>
            <AppButton
              title={`Board All at School (${summary.pending})`}
              color={COLORS.success}
              loading={bulkBusy}
              onPress={handleBulkBoard}
            />
          </View>
        ) : null}

        <View style={styles.list}>
          {visibleStudents.map((student) => {
            const busy = mutatingId === student.id;
            const isAbsent = student.boardingStatus === 'absent';
            const alreadyBoarded =
              student.boardingStatus === 'boarded' || student.boardingStatus === 'dropped';

            return (
              <View
                key={student.id}
                style={[styles.card, isAbsent && styles.absentCard]}
              >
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
                    {isAbsent && student.absentReason ? (
                      <Text style={styles.reasonText}>Reason: {student.absentReason}</Text>
                    ) : null}
                    {(todayRequestsByStudent.get(student.id) || []).map((req) => (
                      <Text
                        key={req.id}
                        style={
                          req.type === 'leave'
                            ? styles.requestLeaveText
                            : styles.requestStopText
                        }
                      >
                        {req.type === 'leave'
                          ? `Approved Leave Today (${req.tripsAffected})`
                          : `Temp Stop: ${req.temporaryStop || 'Updated'}${
                              req.authorizedReceiver ? ` • Receiver: ${req.authorizedReceiver}` : ''
                            }`}
                      </Text>
                    ))}
                  </View>
                  <StudentStatusBadge status={student.boardingStatus} />
                </TouchableOpacity>

                {!alreadyBoarded ? (
                  <View style={styles.footerRow}>
                    <CallParentChip phone={student.parentPhone} />
                    {isAbsent ? (
                      <TouchableOpacity
                        disabled={busy}
                        style={styles.secondaryBtn}
                        onPress={() => confirmLateBoard(student.id, student.fullName)}
                      >
                        <Text style={styles.secondaryBtnText}>Boarded Late</Text>
                      </TouchableOpacity>
                    ) : (
                      <>
                        <TouchableOpacity
                          disabled={busy}
                          style={[styles.smallBtn, { backgroundColor: COLORS.success }]}
                          onPress={() => handleMark(student.id, 'boarded')}
                        >
                          <Text style={styles.smallBtnText}>Board</Text>
                        </TouchableOpacity>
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
                          <Text style={[styles.smallBtnText, { color: '#FCA5A5' }]}>
                            Mark Absent
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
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
  absentCard: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.danger,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 4 },
  reasonText: { color: '#FCA5A5', fontSize: 12, marginTop: 4, fontWeight: '600' },
  requestLeaveText: { color: '#FCD34D', fontSize: 11, marginTop: 4, fontWeight: '700' },
  requestStopText: { color: '#93C5FD', fontSize: 11, marginTop: 4, fontWeight: '700' },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  smallBtn: {
    flex: 1,
    minWidth: 96,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  smallBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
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
