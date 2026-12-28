import React, { useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AppThemeColors, useAppPreferences } from '../../../store/appPreferencesStore';
import { callPhoneNumber, StudentStatusBadge } from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList, BoardingStatus } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

const STATUS_FILTERS: ('all' | BoardingStatus)[] = ['all', 'pending', 'boarded', 'dropped', 'absent'];

const STATUS_LABELS: Record<'en' | 'ta', Record<'all' | BoardingStatus, string>> = {
  en: { all: 'All', pending: 'Pending', boarded: 'Boarded', dropped: 'Dropped', absent: 'Absent' },
  ta: { all: 'அனைத்தும்', pending: 'காத்திருப்பு', boarded: 'ஏறியவர்', dropped: 'இறங்கியவர்', absent: 'விடுப்பு' },
};

export function StudentListScreen() {
  const navigation = useNavigation<NavProp>();
  const { colors, language } = useAppPreferences();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isTa = language === 'ta';
  const { assignedTrip, stops, students, refreshing, refresh } = useAttendant();

  const [viewTab, setViewTab] = useState<'total' | 'today'>('total');
  const [todayFilter, setTodayFilter] = useState<'all' | 'present' | 'absent' | 'pending'>('all');
  const [search, setSearch] = useState('');
  const [stopId, setStopId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | BoardingStatus>('all');

  const todayCounts = useMemo(() => {
    const present = students.filter(
      (s) => s.boardingStatus === 'boarded' || s.boardingStatus === 'dropped'
    ).length;
    const absent = students.filter((s) => s.boardingStatus === 'absent').length;
    const pending = students.filter((s) => s.boardingStatus === 'pending').length;
    return { present, absent, pending };
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesStop = stopId === 'all' || s.stopId === stopId;
      const matchesStatus =
        viewTab === 'total'
          ? statusFilter === 'all' || s.boardingStatus === statusFilter
          : todayFilter === 'all' ||
            (todayFilter === 'present' &&
              (s.boardingStatus === 'boarded' || s.boardingStatus === 'dropped')) ||
            (todayFilter === 'absent' && s.boardingStatus === 'absent') ||
            (todayFilter === 'pending' && s.boardingStatus === 'pending');
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.gradeSection.toLowerCase().includes(q) ||
        s.stopName.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.parentPhone.toLowerCase().includes(q);
      return matchesStop && matchesStatus && matchesSearch;
    });
  }, [students, stopId, statusFilter, todayFilter, viewTab, search]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.amber} />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.headerTitle}>{isTa ? 'மாணவர்கள்' : 'Students'}</Text>
            <Text style={styles.headerSub}>
              {assignedTrip
                ? `${assignedTrip.busCode} • ${assignedTrip.routeCode}`
                : isTa
                  ? 'பேருந்து மாணவர் பட்டியல்'
                  : 'Assigned bus roster'}
            </Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countText}>{filtered.length}</Text>
          </View>
        </View>

        <View style={styles.segmentWrap}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setViewTab('total')}
            style={[styles.segmentBtn, viewTab === 'total' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, viewTab === 'total' && styles.segmentTextActive]}>
              {isTa ? `மொத்த மாணவர்கள் (${students.length})` : `Total Students (${students.length})`}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setViewTab('today')}
            style={[styles.segmentBtn, viewTab === 'today' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, viewTab === 'today' && styles.segmentTextActive]}>
              {isTa ? 'இன்றைய பட்டியல்' : "Today's List"}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={isTa ? 'பெயர், நிறுத்தம், பெற்றோர் தேடுக...' : 'Search student, stop, or parent...'}
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {viewTab === 'today' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            <View style={styles.chipsRow}>
              {(
                [
                  { key: 'all', label: isTa ? `அனைத்தும் (${students.length})` : `All (${students.length})` },
                  { key: 'present', label: isTa ? `வருகை (${todayCounts.present})` : `Present (${todayCounts.present})` },
                  { key: 'absent', label: isTa ? `விடுப்பு (${todayCounts.absent})` : `Absent (${todayCounts.absent})` },
                  { key: 'pending', label: isTa ? `காத்திருப்பு (${todayCounts.pending})` : `Pending (${todayCounts.pending})` },
                ] as const
              ).map((item) => {
                const active = todayFilter === item.key;
                return (
                  <TouchableOpacity
                    key={item.key}
                    onPress={() => setTodayFilter(item.key)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        ) : null}

        <View style={{ marginBottom: 4 }} />

        {filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={28} color={colors.textMuted} />
            <Text style={styles.emptyText}>
              {isTa ? 'மாணவர்கள் எவரும் இல்லை.' : 'No students match your filter.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {filtered.map((student) => (
              <TouchableOpacity
                key={student.id}
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('StudentDetails', {
                    studentId: student.id,
                    readOnly: viewTab === 'total',
                  })
                }
                style={styles.studentCard}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {student.fullName.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName} numberOfLines={1}>
                    {student.fullName}
                  </Text>
                  <Text style={styles.studentMeta} numberOfLines={1}>
                    {student.gradeSection} • {student.stopName}
                  </Text>
                </View>
                {viewTab === 'today' ? (
                  <StudentStatusBadge status={student.boardingStatus} />
                ) : null}
                {student.parentPhone ? (
                  <TouchableOpacity
                    onPress={() => callPhoneNumber(student.parentPhone)}
                    style={styles.callIconBtn}
                  >
                    <Ionicons name="call" size={16} color={colors.amberOn} />
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (c: AppThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, paddingBottom: 36 },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    headerTitle: { fontSize: 22, fontWeight: '800', color: c.text },
    headerSub: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    countPill: {
      backgroundColor: c.amber,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 99,
    },
    countText: { color: c.amberOn, fontSize: 13, fontWeight: '800' },
    segmentWrap: {
      flexDirection: 'row',
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 4,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: 12,
      gap: 4,
    },
    segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
    segmentBtnActive: { backgroundColor: c.amber },
    segmentText: { fontSize: 12, fontWeight: '700', color: c.textMuted },
    segmentTextActive: { color: c.amberOn },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 12,
    },
    searchInput: { flex: 1, fontSize: 14, color: c.text },
    chipsScroll: { marginBottom: 10 },
    chipsRow: { flexDirection: 'row', gap: 8 },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 7,
      borderRadius: 99,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    chipActive: { backgroundColor: c.amber, borderColor: c.amber },
    chipText: { fontSize: 12, fontWeight: '700', color: c.textMuted },
    chipTextActive: { color: c.amberOn },
    stopChip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    stopChipActive: { backgroundColor: c.infoBg, borderColor: c.info },
    stopChipText: { fontSize: 12, fontWeight: '600', color: c.textMuted },
    stopChipTextActive: { color: c.info, fontWeight: '700' },
    emptyCard: {
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 28,
      alignItems: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: c.border,
      marginTop: 10,
    },
    emptyText: { fontSize: 13, color: c.textMuted },
    studentCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.warningBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontSize: 16, fontWeight: '800', color: c.warning },
    studentName: { fontSize: 14, fontWeight: '700', color: c.text },
    studentMeta: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    callIconBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: c.amber,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
