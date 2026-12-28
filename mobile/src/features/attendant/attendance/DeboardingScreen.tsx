import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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

export function DeboardingScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const {
    tripType,
    assignedTrip,
    students,
    summary,
    requests,
    mutatingId,
    refreshing,
    refresh,
    markStudentStatus,
    deboardAllBoarded,
  } = useAttendant();

  const isMorning = tripType === 'morning_pickup';

  const todayStopChangeByStudent = useMemo(() => {
    const map = new Map<number, (typeof requests)[number]>();
    for (const req of requests) {
      if (
        req.type === 'pickup_change' &&
        req.isToday &&
        isRequestForTripType(req.tripsAffected, tripType) &&
        (req.status === 'approved' || req.status === 'confirmed')
      ) {
        map.set(req.studentId, req);
      }
    }
    return map;
  }, [requests, tripType]);

  const [bulkBusy, setBulkBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; tone: BannerTone } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const boardedStudents = useMemo(
    () => students.filter((s) => s.boardingStatus === 'boarded'),
    [students]
  );

  const droppedStudents = useMemo(
    () => students.filter((s) => s.boardingStatus === 'dropped'),
    [students]
  );

  const handleBulkDeboard = async () => {
    try {
      setBulkBusy(true);
      setError(null);
      const msg = await deboardAllBoarded();
      setFeedback({ message: msg, tone: 'info' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to deboard students');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDeboard = async (studentId: number, fallbackStopName: string) => {
    try {
      setError(null);
      setFeedback(null);
      const stopChange = todayStopChangeByStudent.get(studentId);
      const dropStopName = isMorning
        ? 'School Campus'
        : stopChange?.temporaryStop || fallbackStopName;
      const receiverName = !isMorning
        ? stopChange?.authorizedReceiver || undefined
        : undefined;
      await markStudentStatus(studentId, 'dropped', undefined, {
        dropStopName,
        receiverName,
      });
      setFeedback({
        message: isMorning
          ? 'Student marked dropped at school.'
          : 'Student marked as deboarded.',
        tone: 'info',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update deboarding status');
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
          title={isMorning ? 'School Drop-Off' : 'Deboarding Verification'}
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${summary.boarded} on bus • ${summary.dropped} dropped`
              : 'Verify student drop-off'
          }
          onBack={() => navigation.goBack()}
        />

        {feedback ? <StatusBanner message={feedback.message} tone={feedback.tone} /> : null}
        {error ? <StatusBanner message={error} tone="danger" /> : null}

        {boardedStudents.length > 0 ? (
          <View style={{ marginBottom: 14 }}>
            <AppButton
              title={
                isMorning
                  ? `Drop All at School (${boardedStudents.length})`
                  : `Deboard All on Bus (${boardedStudents.length})`
              }
              color={COLORS.info}
              loading={bulkBusy}
              onPress={handleBulkDeboard}
            />
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Currently On Bus ({boardedStudents.length})</Text>
        <View style={styles.list}>
          {boardedStudents.map((student) => {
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
                      {student.gradeSection} • Drop Stop: {student.stopName} ({student.stopTime})
                    </Text>
                    <Text style={styles.parentMeta}>
                      Guardian: {student.parentName || '—'} ({student.parentPhone || '—'})
                    </Text>
                    {todayStopChangeByStudent.get(student.id) ? (
                      <Text style={styles.stopChangeNote}>
                        Temp Stop:{' '}
                        {todayStopChangeByStudent.get(student.id)?.temporaryStop || 'Updated'}
                        {todayStopChangeByStudent.get(student.id)?.authorizedReceiver
                          ? ` • Receiver: ${todayStopChangeByStudent.get(student.id)?.authorizedReceiver}`
                          : ''}
                      </Text>
                    ) : null}
                  </View>
                  <StudentStatusBadge status={student.boardingStatus} />
                </TouchableOpacity>

                <View style={styles.footerRow}>
                  <CallParentChip phone={student.parentPhone} />
                  <TouchableOpacity
                    disabled={busy}
                    style={[styles.deboardBtn, { backgroundColor: COLORS.info }]}
                    onPress={() => handleDeboard(student.id, student.stopName)}
                  >
                    <Text style={styles.deboardBtnText}>
                      {isMorning ? 'Dropped at School' : 'Mark Deboarded (Dropped)'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
          {boardedStudents.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>No students currently boarded on the bus.</Text>
            </View>
          ) : null}
        </View>

        <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
          Already Deboarded ({droppedStudents.length})
        </Text>
        <View style={styles.list}>
          {droppedStudents.map((student) => (
            <TouchableOpacity
              key={student.id}
              style={styles.card}
              onPress={() => navigation.navigate('StudentDetails', { studentId: student.id })}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.name}>{student.fullName}</Text>
                  <Text style={styles.meta}>
                    {student.gradeSection} • {student.stopName}
                  </Text>
                </View>
                <StudentStatusBadge status={student.boardingStatus} />
              </View>
            </TouchableOpacity>
          ))}
          {droppedStudents.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>No students deboarded yet.</Text>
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
  parentMeta: { color: '#93C5FD', fontSize: 12, marginTop: 4, fontWeight: '600' },
  stopChangeNote: { color: '#FCD34D', fontSize: 11, marginTop: 4, fontWeight: '700' },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  deboardBtn: {
    flex: 1,
    minWidth: 160,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  deboardBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
});
