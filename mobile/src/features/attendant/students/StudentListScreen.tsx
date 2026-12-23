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
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import {
  callPhoneNumber,
  ScreenTopBar,
  StudentStatusBadge,
} from '../components/AttendantPrimitives';
import { useAttendant } from '../store/AttendantContext';
import { AttendantStackParamList, BoardingStatus } from '../types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

const STATUS_FILTERS: ('all' | BoardingStatus)[] = ['all', 'pending', 'boarded', 'dropped', 'absent'];

export function StudentListScreen() {
  const theme = ROLE_THEMES.attendant;
  const navigation = useNavigation<NavProp>();
  const { assignedTrip, stops, students, refreshing, refresh } = useAttendant();

  const [search, setSearch] = useState('');
  const [stopId, setStopId] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | BoardingStatus>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const matchesStop = stopId === 'all' || s.stopId === stopId;
      const matchesStatus = statusFilter === 'all' || s.boardingStatus === statusFilter;
      const matchesSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.gradeSection.toLowerCase().includes(q) ||
        s.stopName.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q) ||
        s.parentPhone.toLowerCase().includes(q);
      return matchesStop && matchesStatus && matchesSearch;
    });
  }, [students, stopId, statusFilter, search]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.accent} />
        }
      >
        <ScreenTopBar
          title="Student List"
          subtitle={
            assignedTrip
              ? `${assignedTrip.busCode} • ${assignedTrip.routeCode} (${students.length} students)`
              : 'Assigned bus roster'
          }
          onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        />

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search student, class, stop, or parent..."
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          <TouchableOpacity
            style={[styles.pill, stopId === 'all' && { borderColor: theme.accent, backgroundColor: `${theme.accent}22` }]}
            onPress={() => setStopId('all')}
          >
            <Text style={[styles.pillText, stopId === 'all' && { color: COLORS.text }]}>
              All Stops ({students.length})
            </Text>
          </TouchableOpacity>
          {stops.map((st) => (
            <TouchableOpacity
              key={st.id}
              style={[
                styles.pill,
                stopId === st.id && { borderColor: theme.accent, backgroundColor: `${theme.accent}22` },
              ]}
              onPress={() => setStopId(st.id)}
            >
              <Text style={[styles.pillText, stopId === st.id && { color: COLORS.text }]}>
                #{st.stopOrder} {st.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillScroll}>
          {STATUS_FILTERS.map((st) => (
            <TouchableOpacity
              key={st}
              style={[
                styles.pill,
                statusFilter === st && { borderColor: theme.accent, backgroundColor: `${theme.accent}22` },
              ]}
              onPress={() => setStatusFilter(st)}
            >
              <Text style={[styles.pillText, statusFilter === st && { color: COLORS.text }]}>
                {st.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.list}>
          {filtered.map((student) => (
            <TouchableOpacity
              key={student.id}
              style={styles.card}
              onPress={() => navigation.navigate('StudentDetails', { studentId: student.id })}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.name}>{student.fullName}</Text>
                  <Text style={styles.meta}>
                    {student.gradeSection} • Stop #{student.stopOrder} {student.stopName} (
                    {student.stopTime})
                  </Text>
                </View>
                <StudentStatusBadge status={student.boardingStatus} />
              </View>

              <View style={styles.parentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.parentText}>
                    Parent: {student.parentName || 'Not provided'}
                  </Text>
                  {student.parentPhone ? (
                    <Text style={styles.parentSub}>{student.parentPhone}</Text>
                  ) : null}
                </View>
                {student.parentPhone ? (
                  <TouchableOpacity
                    style={styles.callBtn}
                    onPress={() => callPhoneNumber(student.parentPhone)}
                  >
                    <Ionicons name="call" size={14} color={COLORS.success} />
                    <Text style={styles.callBtnText}>Call</Text>
                  </TouchableOpacity>
                ) : null}
                <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
              </View>
            </TouchableOpacity>
          ))}

          {filtered.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.meta}>No students match your filter.</Text>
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 14 },
  pillScroll: { marginBottom: 10 },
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
  list: { gap: 10, marginTop: 4 },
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
  parentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  parentText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  parentSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  callBtnText: { color: '#6EE7B7', fontSize: 12, fontWeight: '700' },
});
