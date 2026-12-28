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
import { StatusBadge } from '../../../shared/components/UI';
import { useRoleHomeData } from '../../../shared/hooks/useRoleHomeData';
import { AppThemeColors, useAppPreferences } from '../../../store/appPreferencesStore';
import { useAuth } from '../../../store/authStore';
import { attendantApi } from '../../attendant/services/attendantApi';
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
  const navigation = useNavigation<NavProp>();
  const { user } = useAuth();
  const { colors, language } = useAppPreferences();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isTa = language === 'ta';

  const { data, loading, refreshing, error, refresh } =
    useRoleHomeData<DriverHomePayload>('/api/home/driver');
  const { summary, students, mutatingId, markStudentStatus, refresh: refreshTransport } =
    useAttendant();
  const [updatingTrip, setUpdatingTrip] = useState(false);
  const [optimistic, setOptimistic] = useState<{
    status?: string;
    tripType?: string;
    nextStopName?: string;
    delayMinutes?: number;
  }>({});

  const trip = data?.activeTrip;
  const stops = data?.stops || [];
  const currentStatus = optimistic.status ?? trip?.status ?? 'scheduled';
  const currentTripType = optimistic.tripType ?? trip?.tripType ?? 'morning_pickup';
  const currentNextStop = optimistic.nextStopName ?? trip?.nextStopName ?? '';
  const currentDelay = optimistic.delayMinutes ?? trip?.delayMinutes ?? 0;
  const isInProgress = currentStatus === 'in_progress';
  const isEveningDrop = currentTripType === 'evening_drop';
  const atSchool = currentNextStop.toLowerCase().includes('campus');
  const orderedStops = useMemo(
    () => (currentTripType === 'evening_drop' ? [...stops].reverse() : stops),
    [stops, currentTripType]
  );
  const stopStudents = useMemo(
    () => students.filter((s) => s.stopName === currentNextStop),
    [students, currentNextStop]
  );

  const handleUpdateTrip = async (payload: {
    status?: 'scheduled' | 'in_progress';
    tripType?: 'morning_pickup' | 'evening_drop';
    nextStopName?: string;
    delayMinutes?: number;
  }) => {
    setOptimistic((prev) => ({ ...prev, ...payload }));
    try {
      setUpdatingTrip(true);
      await attendantApi.updateTripStatus(payload);
      await Promise.all([refresh(), refreshTransport()]);
    } finally {
      setUpdatingTrip(false);
    }
  };
  const tripTypeLabel = isEveningDrop
    ? isTa
      ? 'மாலை இறக்கம்'
      : 'Evening Drop'
    : isTa
      ? 'காலை ஏற்றம்'
      : 'Morning Pickup';

  const handleRefresh = () => {
    refresh();
    refreshTransport();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.amber} />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>
              {isTa ? 'வணக்கம்,' : 'Welcome,'} {user?.fullName || 'Driver'}
            </Text>
            <Text style={styles.headerSub}>
              {user?.schoolName || 'School Transport'}
            </Text>
          </View>
          <StatusBadge label={isTa ? 'ஓட்டுநர்' : 'DRIVER'} tone="warning" />
        </View>

        {loading && !data ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color={colors.amber} />
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : (
          <>
            {/* 1. Top Bus & Trip Card */}
            <View style={styles.heroCard}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.busTitle}>
                    {trip ? `${trip.busCode} • ${trip.registrationNumber}` : isTa ? 'பயணம் இல்லை' : 'No Active Trip'}
                  </Text>
                  <Text style={styles.routeSub}>
                    {trip ? `${trip.routeCode} - ${trip.routeName} • ${tripTypeLabel}` : ''}
                  </Text>
                </View>
                <StatusBadge
                  label={isInProgress ? (isTa ? 'செயலில்' : 'IN PROGRESS') : (isTa ? 'திட்டமிட்டது' : 'SCHEDULED')}
                  tone={isInProgress ? 'success' : 'info'}
                />
              </View>

              {trip ? (
                <>
                  <View style={styles.tripTypeRow}>
                    {(['morning_pickup', 'evening_drop'] as const).map((typeKey) => {
                      const active = currentTripType === typeKey;
                      return (
                        <TouchableOpacity
                          key={typeKey}
                          disabled={updatingTrip || isInProgress}
                          onPress={() => {
                            const targetStop =
                              typeKey === 'evening_drop'
                                ? stops[stops.length - 1]?.name
                                : stops[0]?.name;
                            handleUpdateTrip({
                              tripType: typeKey,
                              ...(targetStop ? { nextStopName: targetStop } : {}),
                            });
                          }}
                          style={[
                            styles.tripTypeBtn,
                            active && { backgroundColor: colors.amber, borderColor: colors.amber },
                            isInProgress && { opacity: 0.5 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tripTypeText,
                              active && { color: colors.amberOn },
                            ]}
                          >
                            {typeKey === 'morning_pickup'
                              ? isTa
                                ? 'காலை ஏற்றம்'
                                : 'Morning Pickup'
                              : isTa
                                ? 'மாலை இறக்கம்'
                                : 'Evening Drop'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    disabled={updatingTrip}
                    onPress={() =>
                      handleUpdateTrip({
                        status: isInProgress ? 'scheduled' : 'in_progress',
                        ...(!isInProgress && orderedStops[0]?.name
                          ? { nextStopName: orderedStops[0].name }
                          : {}),
                      })
                    }
                    style={[
                      styles.tripBtn,
                      { backgroundColor: isInProgress ? colors.danger : colors.amber },
                    ]}
                  >
                  <Ionicons
                    name={isInProgress ? 'stop-circle-outline' : 'play-circle-outline'}
                    size={18}
                    color={isInProgress ? '#FFFFFF' : colors.amberOn}
                  />
                  <Text
                    style={[
                      styles.tripBtnText,
                      { color: isInProgress ? '#FFFFFF' : colors.amberOn },
                    ]}
                  >
                    {isInProgress
                      ? isTa
                        ? 'பயணத்தை முடி'
                        : 'End Trip'
                      : isTa
                        ? 'பயணத்தை தொடங்கு'
                        : 'Start Trip'}
                  </Text>
                </TouchableOpacity>
                </>
              ) : (
              <View style={styles.readyCard}>
                <View style={styles.readyIconBox}>
                  <Ionicons name="bus-outline" size={28} color={colors.amber} />
                </View>
                <Text style={styles.readyTitle}>
                  {isTa ? 'பயணம் தொடங்க தயார்' : 'Ready to Start Trip'}
                </Text>
                <Text style={styles.readySub}>
                  {isTa
                    ? `${orderedStops.length} நிறுத்தங்கள் • காலை / மாலை தேர்ந்தெடுத்து பயணத்தைத் தொடங்குங்கள்.`
                    : `${orderedStops.length} stops • Select Morning Pickup or Evening Drop above and tap Start Trip.`}
                </Text>
              </View>
            )}
            </View>

            {/* 2. Today's Summary (4 Stat Boxes) */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{summary.total}</Text>
                <Text style={styles.statLabel}>{isTa ? 'மொத்தம்' : 'Total'}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: colors.success }]}>
                  {summary.boarded + summary.dropped}
                </Text>
                <Text style={styles.statLabel}>{isTa ? 'ஏறியவர்' : 'Boarded'}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: colors.info }]}>
                  {summary.dropped}
                </Text>
                <Text style={styles.statLabel}>{isTa ? 'இறங்கியவர்' : 'Dropped'}</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statValue, { color: colors.danger }]}>
                  {summary.absent}
                </Text>
                <Text style={styles.statLabel}>{isTa ? 'விடுப்பு' : 'Absent'}</Text>
              </View>
            </View>

            {/* 3. Next Stop Card */}
            {trip && isInProgress ? (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.nextStopLeft}>
                    <View style={styles.stopIconBox}>
                      <Ionicons name="location" size={18} color={colors.amber} />
                    </View>
                    <View>
                      <Text style={styles.cardLabel}>{isTa ? 'அடுத்த நிறுத்தம்' : 'NEXT STOP'}</Text>
                      <Text style={styles.nextStopName}>{currentNextStop}</Text>
                      <Text style={styles.delayText}>
                        {currentDelay > 0
                          ? isTa
                            ? `${currentDelay} நிமிடம் தாமதம்`
                            : `${currentDelay}m Delayed`
                          : isTa
                            ? 'சரியான நேரத்தில்'
                            : 'On Time'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {orderedStops.length > 0 ? (
                      <TouchableOpacity
                        disabled={updatingTrip}
                        onPress={() => {
                          const idx = orderedStops.findIndex((s) => s.name === currentNextStop);
                          const next = orderedStops[(idx + 1) % orderedStops.length];
                          if (next) handleUpdateTrip({ nextStopName: next.name });
                        }}
                        style={styles.miniBtn}
                      >
                        <Text style={styles.miniBtnText}>{isTa ? 'அடுத்தது' : 'Next Stop'}</Text>
                      </TouchableOpacity>
                    ) : (
              <View style={styles.readyCard}>
                <View style={styles.readyIconBox}>
                  <Ionicons name="bus-outline" size={28} color={colors.amber} />
                </View>
                <Text style={styles.readyTitle}>
                  {isTa ? 'பயணம் தொடங்க தயார்' : 'Ready to Start Trip'}
                </Text>
                <Text style={styles.readySub}>
                  {isTa
                    ? `${orderedStops.length} நிறுத்தங்கள் • காலை / மாலை தேர்ந்தெடுத்து பயணத்தைத் தொடங்குங்கள்.`
                    : `${orderedStops.length} stops • Select Morning Pickup or Evening Drop above and tap Start Trip.`}
                </Text>
              </View>
            )}
                    <TouchableOpacity
                      disabled={updatingTrip}
                      onPress={() =>
                        handleUpdateTrip({ delayMinutes: currentDelay > 0 ? 0 : 10 })
                      }
                      style={[
                        styles.miniBtn,
                        currentDelay > 0 && { borderColor: colors.danger },
                      ]}
                    >
                      <Text
                        style={[
                          styles.miniBtnText,
                          currentDelay > 0 && { color: colors.danger },
                        ]}
                      >
                        {currentDelay > 0 ? (isTa ? 'சரி' : 'On Time') : '+10m'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : null}

            {/* 4. Quick Actions (2x2 Grid) — shown when trip is in progress */}
            {isInProgress ? (
              <>
                <Text style={styles.sectionTitle}>{isTa ? 'விரைவு செயல்கள்' : 'Quick Actions'}</Text>
                <View style={styles.grid}>
              {[
                isEveningDrop
                  ? atSchool
                    ? {
                        label: isTa ? 'பள்ளியில் ஏற்றம்' : 'Board at School',
                        icon: 'log-in-outline' as const,
                        color: colors.success,
                        onPress: () => navigation.navigate('Boarding'),
                      }
                    : {
                        label: isTa ? 'நிறுத்தத்தில் இறக்கம்' : 'Stop Deboarding',
                        icon: 'log-out-outline' as const,
                        color: colors.info,
                        onPress: () => navigation.navigate('Deboarding'),
                      }
                  : atSchool
                    ? {
                        label: isTa ? 'பள்ளியில் இறக்கம்' : 'Drop at School',
                        icon: 'log-out-outline' as const,
                        color: colors.info,
                        onPress: () => navigation.navigate('Deboarding'),
                      }
                    : {
                        label: isTa ? 'நிறுத்தத்தில் ஏற்றம்' : 'Pickup Boarding',
                        icon: 'log-in-outline' as const,
                        color: colors.success,
                        onPress: () => navigation.navigate('Boarding'),
                      },
                {
                  label: isTa ? 'மாணவர்கள்' : 'Students',
                  icon: 'people-outline' as const,
                  color: colors.amber,
                  onPress: () => navigation.navigate('StudentList'),
                },
                {
                  label: isTa ? 'SOS அவசரம்' : 'SOS Alert',
                  icon: 'warning-outline' as const,
                  color: colors.danger,
                  onPress: () => navigation.navigate('SosEmergency'),
                },
              ].map((item) => (
                <TouchableOpacity
                  key={item.label}
                  activeOpacity={0.85}
                  onPress={item.onPress}
                  style={styles.actionCard}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: `${item.color}18` }]}>
                    <Ionicons name={item.icon} size={22} color={item.color} />
                  </View>
                  <Text style={styles.actionLabel}>{item.label}</Text>
                </TouchableOpacity>
              ))}
                </View>

                {atSchool ? (
                  <>
                    <View style={styles.readyCard}>
                      <View style={styles.readyIconBox}>
                        <Ionicons name="school" size={26} color={colors.amber} />
                      </View>
                      <Text style={styles.readyTitle}>
                        {isTa ? 'பள்ளி வளாகம் (Main Campus)' : 'Main Campus (School)'}
                      </Text>
                      <Text style={styles.readySub}>
                        {isEveningDrop
                          ? isTa
                            ? 'மாலை பயணத்திற்கு மாணவர்களை பேருந்தில் ஏற்றவும்.'
                            : 'Board students at Main Campus before starting the evening drop.'
                          : isTa
                            ? 'ஏறிய மாணவர்களைச் சரிபார்த்து இறக்கவும்.'
                            : 'School reached! Verify and drop boarded students.'}
                      </Text>
                    </View>
                    {(() => {
                      const schoolList = isEveningDrop
                        ? students.filter((s) => s.boardingStatus === 'pending')
                        : students.filter((s) => s.boardingStatus === 'boarded');
                      const targetStatus = isEveningDrop ? 'boarded' : 'dropped';
                      return (
                        <View style={{ gap: 8 }}>
                          <Text style={styles.sectionTitle}>
                            {isEveningDrop
                              ? isTa
                                ? `ஏற்ற வேண்டிய மாணவர்கள் (${schoolList.length})`
                                : `Students to Board (${schoolList.length})`
                              : isTa
                                ? `பேருந்தில் உள்ள மாணவர்கள் (${schoolList.length})`
                                : `Boarded Students (${schoolList.length})`}
                          </Text>
                          {schoolList.map((st) => (
                            <View key={st.id} style={styles.stopStudentRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.stopStudentName}>{st.fullName}</Text>
                                <Text style={styles.routeSub}>
                                  {st.gradeSection} • {st.stopName}
                                </Text>
                              </View>
                              <TouchableOpacity
                                disabled={mutatingId === st.id}
                                onPress={() => markStudentStatus(st.id, targetStatus)}
                                style={[
                                  styles.miniBtn,
                                  { backgroundColor: colors.amber, borderColor: colors.amber },
                                ]}
                              >
                                <Text style={[styles.miniBtnText, { color: colors.amberOn }]}>
                                  {isEveningDrop
                                    ? isTa
                                      ? 'ஏற்று'
                                      : 'Board'
                                    : isTa
                                      ? 'இறக்கு'
                                      : 'Drop'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      );
                    })()}
                  </>
                ) : (
                  <>
                    <Text style={styles.sectionTitle}>
                      {isTa
                        ? `${currentNextStop} மாணவர்கள் (${stopStudents.length})`
                        : `Students at ${currentNextStop} (${stopStudents.length})`}
                    </Text>
                    {stopStudents.length === 0 ? (
                      <View style={styles.card}>
                        <Text style={styles.routeSub}>
                          {isTa ? 'இந்த நிறுத்தத்தில் மாணவர்கள் இல்லை.' : 'No students at this stop.'}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ gap: 8 }}>
                        {stopStudents.map((st) => {
                          const busy = mutatingId === st.id;
                          const isAbsent = st.boardingStatus === 'absent';
                          const targetStatus = isEveningDrop ? 'dropped' : 'boarded';
                          const done = st.boardingStatus === targetStatus;
                          return (
                            <View key={st.id} style={styles.stopStudentRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.stopStudentName}>{st.fullName}</Text>
                                <Text style={styles.routeSub}>{st.gradeSection}</Text>
                              </View>
                              {isAbsent ? (
                                <View
                                  style={[
                                    styles.miniBtn,
                                    { backgroundColor: colors.dangerBg, borderColor: colors.danger },
                                  ]}
                                >
                                  <Text style={[styles.miniBtnText, { color: colors.danger }]}>
                                    {isTa ? 'விடுப்பு' : 'Absent'}
                                  </Text>
                                </View>
                              ) : (
                                <TouchableOpacity
                                  disabled={busy}
                                  onPress={() =>
                                    markStudentStatus(st.id, done ? 'pending' : targetStatus)
                                  }
                                  style={[
                                    styles.miniBtn,
                                    {
                                      backgroundColor: done ? colors.successBg : colors.amber,
                                      borderColor: done ? colors.success : colors.amber,
                                    },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.miniBtnText,
                                      { color: done ? colors.success : colors.amberOn },
                                    ]}
                                  >
                                    {done
                                      ? isTa
                                        ? 'முடிந்தது'
                                        : 'Done'
                                      : isEveningDrop
                                        ? isTa
                                          ? 'இறக்கு'
                                          : 'Drop'
                                        : isTa
                                          ? 'ஏற்று'
                                          : 'Board'}
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </>
                )}
              </>
            ) : (
              <View style={styles.readyCard}>
                <View style={styles.readyIconBox}>
                  <Ionicons name="bus-outline" size={28} color={colors.amber} />
                </View>
                <Text style={styles.readyTitle}>
                  {isTa ? 'பயணம் தொடங்க தயார்' : 'Ready to Start Trip'}
                </Text>
                <Text style={styles.readySub}>
                  {isTa
                    ? `${orderedStops.length} நிறுத்தங்கள் • காலை / மாலை தேர்ந்தெடுத்து பயணத்தைத் தொடங்குங்கள்.`
                    : `${orderedStops.length} stops • Select Morning Pickup or Evening Drop above and tap Start Trip.`}
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (c: AppThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.bg },
    container: { padding: 16, paddingBottom: 36, gap: 14 },
    headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    greeting: { fontSize: 20, fontWeight: '800', color: c.text },
    headerSub: { fontSize: 12, color: c.textMuted, marginTop: 2 },
    loadingCard: { padding: 40, alignItems: 'center' },
    errorCard: {
      backgroundColor: c.dangerBg,
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.danger,
    },
    errorText: { color: c.danger, fontSize: 13, fontWeight: '600' },
    heroCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      gap: 14,
    },
    heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    busTitle: { fontSize: 16, fontWeight: '800', color: c.text },
    routeSub: { fontSize: 12, color: c.textMuted, marginTop: 3 },
    tripBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 12,
      borderRadius: 12,
    },
    tripBtnText: { fontSize: 14, fontWeight: '800' },
    tripTypeRow: { flexDirection: 'row', gap: 8 },
    tripTypeBtn: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      backgroundColor: c.bg,
    },
    tripTypeText: { fontSize: 12, fontWeight: '700', color: c.textMuted },
    statsRow: { flexDirection: 'row', gap: 10 },
    statCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 14,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.border,
    },
    statValue: { fontSize: 22, fontWeight: '800', color: c.text },
    statLabel: { fontSize: 12, color: c.textMuted, marginTop: 2, fontWeight: '600' },
    card: {
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: c.border,
    },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    nextStopLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    stopIconBox: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: c.warningBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardLabel: { fontSize: 10, fontWeight: '800', color: c.textMuted, letterSpacing: 0.6 },
    nextStopName: { fontSize: 15, fontWeight: '700', color: c.text, marginTop: 2 },
    delayText: { fontSize: 11, color: c.textMuted, marginTop: 2 },
    miniBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.bg,
    },
    miniBtnText: { fontSize: 11, fontWeight: '700', color: c.amber },
    sectionTitle: { fontSize: 15, fontWeight: '800', color: c.text, marginTop: 4 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    actionCard: {
      width: '48%',
      backgroundColor: c.surface,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    actionIconBox: {
      width: 38,
      height: 38,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    actionLabel: { fontSize: 13, fontWeight: '700', color: c.text, flex: 1 },
    stopStudentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    stopStudentName: { fontSize: 14, fontWeight: '700', color: c.text },
    readyCard: {
      backgroundColor: c.surface,
      borderRadius: 16,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.border,
      gap: 8,
      marginTop: 4,
    },
    readyIconBox: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: c.warningBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    readyTitle: { fontSize: 16, fontWeight: '800', color: c.text },
    readySub: { fontSize: 13, color: c.textMuted, textAlign: 'center', lineHeight: 19 },
  });
