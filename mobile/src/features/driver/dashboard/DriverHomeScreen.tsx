import React, { useState } from 'react';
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
import { useRoleHomeData } from '../../../shared/hooks/useRoleHomeData';
import { useAttendant } from '../../attendant/store/AttendantContext';
import { AttendantStackParamList } from '../../attendant/types/attendant.types';

type NavProp = NativeStackNavigationProp<AttendantStackParamList>;

interface DriverHomePayload {
  activeTrip: {
    id: number;
    tripType: string;
    status: string;
    scheduledStart: string;
    nextStopName: string;
    delayMinutes: number;
    checklistDone: number;
    routeCode: string;
    routeName: string;
    busCode: string;
    registrationNumber: string;
    attendantName: string | null;
    attendantPhone: string | null;
  } | null;
  passengerCount: number;
  stops: { id: number; stopOrder: number; name: string; scheduledTime: string }[];
}

export function DriverHomeScreen() {
  const theme = ROLE_THEMES.driver;
  const navigation = useNavigation<NavProp>();
  const { data, loading, refreshing, error, refresh } =
    useRoleHomeData<DriverHomePayload>('/api/home/driver');
  const { summary, refresh: refreshTransport } = useAttendant();
  const [tripActiveOverride, setTripActiveOverride] = useState<string | null>(null);

  const trip = data?.activeTrip;
  const currentStatus = tripActiveOverride || trip?.status || 'scheduled';

  const handleRefresh = () => {
    refresh();
    refreshTransport();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.accent}
          />
        }
      >
        <RoleHeader role="driver" />

        {loading && !data ? (
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : trip ? (
          <>
            <View style={[styles.heroCard, { borderColor: `${theme.accent}55` }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.busText, { color: theme.accent }]}>
                  {trip.busCode} • {trip.registrationNumber}
                </Text>
                <StatusBadge
                  label={currentStatus.replace('_', ' ')}
                  tone={currentStatus === 'delayed' ? 'warning' : 'success'}
                />
              </View>

              <Text style={styles.routeName}>
                {trip.routeCode} — {trip.routeName}
              </Text>
              <Text style={styles.nextStop}>Next Stop: {trip.nextStopName}</Text>

              <View style={styles.metaRow}>
                <View style={styles.metaPill}>
                  <Text style={styles.metaLabel}>Start Time</Text>
                  <Text style={styles.metaVal}>{trip.scheduledStart}</Text>
                </View>
                <View style={styles.metaPill}>
                  <Text style={styles.metaLabel}>Students</Text>
                  <Text style={styles.metaVal}>{data?.passengerCount ?? 0} Assigned</Text>
                </View>
                <View style={styles.metaPill}>
                  <Text style={styles.metaLabel}>On Bus</Text>
                  <Text style={styles.metaVal}>{summary.boarded} Boarded</Text>
                </View>
              </View>

              {trip.attendantName ? (
                <Text style={styles.attendantLine}>
                  Attendant: {trip.attendantName} ({trip.attendantPhone})
                </Text>
              ) : null}
            </View>

            <View style={styles.actionGrid}>
              <TouchableOpacity
                style={[styles.bigAction, { backgroundColor: theme.accent }]}
                onPress={() =>
                  setTripActiveOverride(
                    currentStatus === 'in_progress' ? 'completed' : 'in_progress'
                  )
                }
              >
                <Ionicons
                  name={
                    currentStatus === 'in_progress' ? 'stop-circle-outline' : 'play-circle-outline'
                  }
                  size={26}
                  color="#FFFFFF"
                />
                <Text style={styles.bigActionText}>
                  {currentStatus === 'in_progress' ? 'End Trip' : 'Start Trip'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.bigAction, { backgroundColor: COLORS.danger }]}
                onPress={() => navigation.navigate('SosEmergency')}
              >
                <Ionicons name="warning-outline" size={26} color="#FFFFFF" />
                <Text style={styles.bigActionText}>SOS / Alert</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.quickRow}>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => navigation.navigate('StudentList')}
              >
                <Text style={styles.quickChipText}>Students ({summary.total})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => navigation.navigate('Boarding')}
              >
                <Text style={styles.quickChipText}>Boarding ({summary.pending})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => navigation.navigate('Deboarding')}
              >
                <Text style={styles.quickChipText}>Deboarding ({summary.boarded})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => navigation.navigate('AbsentList')}
              >
                <Text style={styles.quickChipText}>Absent ({summary.absent})</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Ordered Route Stops</Text>
            <View style={styles.stopsCard}>
              {data?.stops.map((stop) => (
                <View key={stop.id} style={styles.stopRow}>
                  <View style={[styles.stopIndex, { backgroundColor: `${theme.accent}22` }]}>
                    <Text style={[styles.stopIndexText, { color: theme.accent }]}>
                      {stop.stopOrder}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stopName}>{stop.name}</Text>
                    <Text style={styles.stopTime}>Scheduled {stop.scheduledTime}</Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.heroCard}>
            <Text style={styles.routeName}>No trips assigned right now.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 32 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  busText: { fontSize: 13, fontWeight: '800' },
  routeName: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  nextStop: { color: COLORS.textMuted, fontSize: 14, marginTop: 4 },
  metaRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  metaPill: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 10,
    padding: 10,
  },
  metaLabel: { color: COLORS.textMuted, fontSize: 11 },
  metaVal: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 3 },
  attendantLine: { color: COLORS.textMuted, fontSize: 12, marginTop: 12 },
  actionGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  bigAction: {
    flex: 1,
    height: 70,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  bigActionText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickChipText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', marginBottom: 10 },
  stopsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stopIndex: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stopIndexText: { fontWeight: '800', fontSize: 13 },
  stopName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  stopTime: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  errorBox: { backgroundColor: COLORS.dangerBg, borderRadius: 12, padding: 14 },
  errorText: { color: '#FCA5A5', fontSize: 13 },
});
