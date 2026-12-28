import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBadge } from '../../../shared/components/UI';
import { AppThemeColors, useAppPreferences } from '../../../store/appPreferencesStore';
import { useAuth } from '../../../store/authStore';
import { callPhoneNumber } from '../../attendant/components/AttendantPrimitives';
import { useAttendant } from '../../attendant/store/AttendantContext';

const AMBER = '#F59E0B';
const AMBER_ON = '#111827';

const PALETTES = {
  dark: {
    bg: '#090E17',
    surface: '#111827',
    border: '#1F2937',
    text: '#F9FAFB',
    textMuted: '#9CA3AF',
    trackActive: '#334155',
    danger: '#EF4444',
    dangerBg: 'rgba(239, 68, 68, 0.12)',
  },
  light: {
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    text: '#0F172A',
    textMuted: '#64748B',
    trackActive: '#CBD5E1',
    danger: '#DC2626',
    dangerBg: 'rgba(220, 38, 38, 0.08)',
  },
};

const LABELS = {
  en: {
    profile: 'Profile',
    driver: 'DRIVER',
    assignedBus: 'Assigned Bus & Route',
    routeStops: 'Covered Stops',
    attendant: 'Attendant',
    noTrip: 'No active trip assigned right now.',
    appearance: 'Appearance',
    dark: 'Dark',
    light: 'Light',
    language: 'Language',
    notifications: 'Notification Preferences',
    tripReminders: 'Trip Start Reminders',
    sosAlerts: 'SOS & Emergency Alerts',
    boardingUpdates: 'Student Boarding Updates',
    signOut: 'Sign Out',
  },
  ta: {
    profile: 'சுயவிவரம்',
    driver: 'ஓட்டுநர்',
    assignedBus: 'ஒதுக்கப்பட்ட பேருந்து & வழித்தடம்',
    routeStops: 'வழித்தட நிறுத்தங்கள்',
    attendant: 'உதவியாளர்',
    noTrip: 'தற்போது செயலில் உள்ள பயணம் இல்லை.',
    appearance: 'தோற்றம்',
    dark: 'இருள்',
    light: 'ஒளி',
    language: 'மொழி',
    notifications: 'அறிவிப்பு அமைப்புகள்',
    tripReminders: 'பயண தொடக்க நினைவூட்டல்கள்',
    sosAlerts: 'SOS & அவசர எச்சரிக்கைகள்',
    boardingUpdates: 'மாணவர் ஏறும்/இறங்கும் தகவல்',
    signOut: 'வெளியேறு',
  },
};

export function DriverProfileScreen() {
  const { user, logout } = useAuth();
  const { assignedTrip, stops } = useAttendant();
  const { themeMode, language: lang, colors: palette, setThemeMode, setLanguage: setLang } =
    useAppPreferences();
  const [tripReminders, setTripReminders] = useState(true);
  const [sosAlerts, setSosAlerts] = useState(true);
  const [boardingUpdates, setBoardingUpdates] = useState(true);

  const t = LABELS[lang];
  const styles = useMemo(() => createStyles(palette), [palette]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.headerTitle}>{t.profile}</Text>

        {/* 1. Hero Driver Card */}
        <View style={styles.heroCard}>
          <View style={styles.topRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(user?.fullName || 'D').slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user?.fullName || 'Driver'}</Text>
              <Text style={styles.sub}>
                {user?.schoolName || 'School Transport'}
                {user?.campusName ? ` • ${user.campusName}` : ''}
              </Text>
            </View>
            <StatusBadge label={t.driver} tone="warning" />
          </View>

          <View style={styles.contactRow}>
            <Text style={styles.contactLabel}>{user?.phone || '-'}</Text>
            <Text style={styles.contactLabel}>{user?.email || '-'}</Text>
          </View>
        </View>

        {/* 2. Assigned Bus & Route */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.assignedBus}</Text>
          {assignedTrip ? (
            <>
              <View style={styles.navRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.navTitle}>
                    {assignedTrip.busCode} ({assignedTrip.registrationNumber})
                  </Text>
                  <Text style={styles.navSub}>
                    {assignedTrip.routeCode} - {assignedTrip.routeName}
                  </Text>
                </View>
                <Ionicons name="bus-outline" size={18} color={AMBER} />
              </View>
              {assignedTrip.attendantName ? (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() =>
                    assignedTrip.attendantPhone && callPhoneNumber(assignedTrip.attendantPhone)
                  }
                  style={styles.navRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.navTitle}>
                      {t.attendant}: {assignedTrip.attendantName}
                    </Text>
                    <Text style={styles.navSub}>
                      {assignedTrip.attendantPhone || '-'}
                    </Text>
                  </View>
                  <Ionicons name="call-outline" size={18} color={AMBER} />
                </TouchableOpacity>
              ) : null}
              {stops.length > 0 ? (
                <View style={styles.stopsSection}>
                  <Text style={styles.stopsHeading}>{t.routeStops}</Text>
                  {stops.map((stop) => (
                    <View key={stop.id} style={styles.stopRow}>
                      <Text style={styles.stopName}>
                        {stop.stopOrder}. {stop.name}
                      </Text>
                      <Text style={styles.stopTime}>{stop.scheduledTime}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <Text style={styles.navSub}>{t.noTrip}</Text>
          )}
        </View>

        {/* 3. Appearance & Language (Pill Toggles) */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>{t.appearance}</Text>
            <View style={styles.pillGroup}>
              {(['dark', 'light'] as const).map((mode) => (
                <TouchableOpacity
                  key={mode}
                  onPress={() => setThemeMode(mode)}
                  style={[styles.pillBtn, themeMode === mode && styles.pillBtnActive]}
                >
                  <Text style={[styles.pillText, themeMode === mode && styles.pillTextActive]}>
                    {mode === 'dark' ? t.dark : t.light}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={[styles.rowBetween, styles.dividerTop]}>
            <Text style={styles.cardTitle}>{t.language}</Text>
            <View style={styles.pillGroup}>
              {(['en', 'ta'] as const).map((code) => (
                <TouchableOpacity
                  key={code}
                  onPress={() => setLang(code)}
                  style={[styles.pillBtn, lang === code && styles.pillBtnActive]}
                >
                  <Text style={[styles.pillText, lang === code && styles.pillTextActive]}>
                    {code === 'en' ? 'EN' : 'தமிழ்'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* 4. Notification Preferences */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t.notifications}</Text>
          {[
            { label: t.tripReminders, value: tripReminders, onChange: setTripReminders },
            { label: t.sosAlerts, value: sosAlerts, onChange: setSosAlerts },
            { label: t.boardingUpdates, value: boardingUpdates, onChange: setBoardingUpdates },
          ].map((pref) => (
            <View key={pref.label} style={styles.switchRow}>
              <Text style={styles.switchLabel}>{pref.label}</Text>
              <Switch
                value={pref.value}
                onValueChange={pref.onChange}
                trackColor={{ false: palette.border, true: palette.trackActive }}
                thumbColor={pref.value ? AMBER : '#FFFFFF'}
              />
            </View>
          ))}
        </View>

        {/* 5. Sign Out */}
        <TouchableOpacity activeOpacity={0.85} onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={18} color={palette.danger} />
          <Text style={styles.logoutText}>{t.signOut}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (p: AppThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: p.bg },
    container: { padding: 16, paddingBottom: 36 },
    headerTitle: { fontSize: 22, fontWeight: '800', color: p.text, marginBottom: 14 },
    heroCard: {
      backgroundColor: p.surface,
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.35)',
      borderRadius: 18,
      padding: 16,
      marginBottom: 14,
    },
    topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: 99,
      backgroundColor: AMBER,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontSize: 18, fontWeight: '800', color: AMBER_ON },
    name: { color: p.text, fontSize: 17, fontWeight: '800' },
    sub: { color: p.textMuted, fontSize: 12, marginTop: 2 },
    contactRow: {
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: p.border,
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 8,
    },
    contactLabel: { color: p.textMuted, fontSize: 12, fontWeight: '600' },
    card: {
      backgroundColor: p.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: p.border,
      padding: 14,
      marginBottom: 14,
      gap: 10,
    },
    cardTitle: { fontSize: 15, fontWeight: '800', color: p.text },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    dividerTop: {
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: p.border,
    },
    navRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 8,
      borderTopWidth: 1,
      borderTopColor: p.border,
    },
    navTitle: { fontSize: 14, fontWeight: '700', color: p.text },
    navSub: { fontSize: 12, color: p.textMuted, marginTop: 2 },
    stopsSection: {
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: p.border,
      gap: 6,
    },
    stopsHeading: { fontSize: 12, fontWeight: '700', color: p.textMuted, marginBottom: 2 },
    stopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    stopName: { fontSize: 13, fontWeight: '600', color: p.text },
    stopTime: { fontSize: 12, color: AMBER, fontWeight: '600' },
    pillGroup: {
      flexDirection: 'row',
      backgroundColor: p.bg,
      borderRadius: 10,
      padding: 3,
      borderWidth: 1,
      borderColor: p.border,
      gap: 4,
    },
    pillBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    pillBtnActive: { backgroundColor: AMBER },
    pillText: { fontSize: 12, fontWeight: '700', color: p.textMuted },
    pillTextActive: { color: AMBER_ON },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingVertical: 4,
    },
    switchLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: p.text },
    logoutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: p.dangerBg,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.3)',
    },
    logoutText: { color: p.danger, fontSize: 15, fontWeight: '700' },
  });
