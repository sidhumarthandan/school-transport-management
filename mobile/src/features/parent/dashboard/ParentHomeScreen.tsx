import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../store/authStore';
import {
  ChildSelectorBar,
  FreshnessBanner,
  LanguageToggle,
  ParentButton,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../components/ParentPrimitives';
import { useParent } from '../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../theme/parentTheme';
import { ParentStackParamList } from '../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

export function ParentHomeScreen() {
  const navigation = useNavigation<Nav>();
  const { user } = useAuth();
  const {
    t,
    selectedChild,
    effectiveConnectivity,
    alerts,
    loading,
    refreshing,
    error,
    refresh,
  } = useParent();

  const latestAlert = alerts[0] || null;
  const isOffline = effectiveConnectivity === 'offline';
  const isStale = effectiveConnectivity === 'stale';

  const freshnessBadge =
    isOffline
      ? { label: t('scheduledLabel'), tone: 'warning' as const }
      : isStale
        ? { label: t('gpsStale'), tone: 'warning' as const }
        : { label: t('liveGps'), tone: 'success' as const };

  return (
    <ParentScreenContainer refreshing={refreshing} onRefresh={refresh}>
      {/* Top Greeting & LanguageToggle */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.portalPill}>
            <Ionicons name="bus" size={12} color={PARENT_COLORS.amber} />
            <Text style={styles.portalPillText}>{t('parentPortal')}</Text>
          </View>
          <Text style={styles.greetingText}>
            {t('greeting')}, {user?.fullName?.split(' ')[0] || 'Parent'}
          </Text>
          <Text style={styles.schoolSub} numberOfLines={1}>
            {user?.schoolName} • {user?.campusName}
          </Text>
        </View>
        <LanguageToggle />
      </View>

      <ChildSelectorBar />

      {selectedChild ? (
        <FreshnessBanner
          mode={effectiveConnectivity}
          lastUpdatedLabel={selectedChild.lastGpsAtLabel}
          showModePreview
        />
      ) : null}

      {loading && !selectedChild ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={PARENT_COLORS.navy} />
        </View>
      ) : error && !selectedChild ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle" size={20} color={PARENT_COLORS.error} />
          <Text style={styles.errorText}>{error}</Text>
          <ParentButton title="Retry" onPress={refresh} variant="outline" />
        </View>
      ) : selectedChild ? (
        <>
          {/* Primary Hero Status Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroHeaderRow}>
              <View style={styles.busBadge}>
                <Ionicons name="bus" size={15} color={PARENT_COLORS.navy} />
                <Text style={styles.busBadgeText}>
                  {selectedChild.busCode} • {selectedChild.routeCode}
                </Text>
              </View>
              <ParentStatusBadge dot label={freshnessBadge.label} tone={freshnessBadge.tone} />
            </View>

            <Text style={styles.heroHeadline}>
              {isOffline
                ? `${selectedChild.tripDirection} • ${t('scheduledLabel')} ${selectedChild.morningPickupTime}`
                : isStale
                  ? `${selectedChild.tripDirection} • ${t('lastKnownLabel')}: ${selectedChild.nextStopName}`
                  : `${selectedChild.tripDirection} • ${selectedChild.etaMinutes} min ETA`}
            </Text>
            <Text style={styles.heroRouteSub}>{selectedChild.routeName}</Text>

            <View style={styles.heroMetrics}>
              <View style={styles.metricTile}>
                <Text style={styles.metricLabel}>{t('assignedStop')}</Text>
                <Text style={styles.metricValue} numberOfLines={2}>
                  {selectedChild.pickupStopName}
                </Text>
                <Text style={styles.metricSub}>
                  {isOffline
                    ? `${t('scheduledLabel')}: ${selectedChild.morningPickupTime}`
                    : isStale
                      ? `${t('lastKnownLabel')}: ${selectedChild.lastGpsAtLabel}`
                      : `${t('liveEtaLabel')}: ${selectedChild.etaMinutes} mins`}
                </Text>
              </View>

              <View style={styles.metricTile}>
                <Text style={styles.metricLabel}>{t('latestAttendance')}</Text>
                <View style={{ marginTop: 6 }}>
                  <ParentStatusBadge
                    label={selectedChild.latestAttendanceLabel}
                    tone={selectedChild.boardingStatus === 'boarded' ? 'success' : 'info'}
                  />
                </View>
                <Text style={styles.metricSub}>{selectedChild.latestAttendanceTime}</Text>
              </View>
            </View>

            <View style={styles.heroActions}>
              <View style={{ flex: 1 }}>
                <ParentButton
                  title={t('trackBusCta')}
                  icon="navigate"
                  variant="accent"
                  onPress={() => navigation.navigate('ParentTabs', { screen: 'TrackBus' })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <ParentButton
                  title={t('tripDetailsCta')}
                  icon="list-outline"
                  variant="outline"
                  onPress={() => navigation.navigate('TripDetails', { childId: selectedChild.id })}
                />
              </View>
            </View>
          </View>

          {/* Latest Alert Preview Card */}
          {latestAlert ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('NotificationDetails', { alertId: latestAlert.id })}
              style={styles.alertCard}
            >
              <View style={styles.alertTop}>
                <View style={styles.alertTitleRow}>
                  <Ionicons
                    name={latestAlert.severity === 'warning' ? 'warning' : 'notifications'}
                    size={16}
                    color={latestAlert.severity === 'warning' ? PARENT_COLORS.amberDark : PARENT_COLORS.info}
                  />
                  <Text style={styles.alertKicker}>{t('latestAlertTitle')}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => navigation.navigate('ParentTabs', { screen: 'Alerts' })}
                >
                  <Text style={styles.viewAllLink}>{t('viewAllAlerts')} →</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.alertHeadline}>{latestAlert.title}</Text>
              <Text style={styles.alertBody} numberOfLines={2}>
                {latestAlert.message}
              </Text>
              <Text style={styles.alertMeta}>
                {latestAlert.eventTime} • {latestAlert.busCode}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* 2x2 Quick Actions Grid */}
          <Text style={styles.sectionTitle}>{t('quickActionsTitle')}</Text>
          <View style={styles.quickGrid}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('ChildTransportDetails', { childId: selectedChild.id })}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: PARENT_COLORS.navySoft }]}>
                <Ionicons name="id-card-outline" size={22} color={PARENT_COLORS.navy} />
              </View>
              <Text style={styles.quickTitle}>{t('actionTransportDetails')}</Text>
              <Text style={styles.quickSub}>{t('actionTransportSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('AttendanceHistory', { childId: selectedChild.id })}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: PARENT_COLORS.successBg }]}>
                <Ionicons name="checkmark-done-circle-outline" size={22} color={PARENT_COLORS.success} />
              </View>
              <Text style={styles.quickTitle}>{t('actionAttendance')}</Text>
              <Text style={styles.quickSub}>{t('actionAttendanceSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Requests', { childId: selectedChild.id })}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: PARENT_COLORS.amberBg }]}>
                <Ionicons name="calendar-outline" size={22} color={PARENT_COLORS.amberDark} />
              </View>
              <Text style={styles.quickTitle}>{t('actionRequests')}</Text>
              <Text style={styles.quickSub}>{t('actionRequestsSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('EmergencyContacts')}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: PARENT_COLORS.errorBg }]}>
                <Ionicons name="call-outline" size={22} color={PARENT_COLORS.error} />
              </View>
              <Text style={styles.quickTitle}>{t('actionEmergency')}</Text>
              <Text style={styles.quickSub}>{t('actionEmergencySub')}</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : null}
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  portalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: PARENT_COLORS.navy,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: PARENT_RADIUS.pill,
    marginBottom: 6,
  },
  portalPillText: {
    color: PARENT_COLORS.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  greetingText: {
    fontSize: 22,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
  },
  schoolSub: {
    fontSize: 12,
    color: PARENT_COLORS.textMuted,
    marginTop: 2,
  },
  centerState: { paddingVertical: 48, alignItems: 'center' },
  errorCard: {
    backgroundColor: PARENT_COLORS.errorBg,
    borderColor: PARENT_COLORS.errorBorder,
    borderWidth: 1,
    borderRadius: PARENT_RADIUS.md,
    padding: 16,
    gap: 10,
  },
  errorText: { color: PARENT_COLORS.error, fontSize: 13, fontWeight: '600' },

  heroCard: {
    backgroundColor: PARENT_COLORS.navy,
    borderRadius: PARENT_RADIUS.xl,
    padding: 16,
    marginBottom: 14,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  busBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: PARENT_COLORS.amber,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: PARENT_RADIUS.pill,
  },
  busBadgeText: {
    color: PARENT_COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
  },
  heroHeadline: {
    color: PARENT_COLORS.white,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
  },
  heroRouteSub: {
    color: '#CBD5E1',
    fontSize: 13,
    marginTop: 3,
  },
  heroMetrics: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    marginBottom: 14,
  },
  metricTile: {
    flex: 1,
    backgroundColor: PARENT_COLORS.navyLight,
    borderRadius: PARENT_RADIUS.md,
    padding: 12,
  },
  metricLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metricValue: {
    color: PARENT_COLORS.white,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  metricSub: {
    color: '#CBD5E1',
    fontSize: 11,
    marginTop: 6,
    fontWeight: '600',
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
  },

  alertCard: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
    marginBottom: 18,
  },
  alertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  alertTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  alertKicker: {
    fontSize: 12,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
    textTransform: 'uppercase',
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '700',
    color: PARENT_COLORS.info,
  },
  alertHeadline: {
    fontSize: 15,
    fontWeight: '800',
    color: PARENT_COLORS.text,
  },
  alertBody: {
    fontSize: 13,
    color: PARENT_COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  alertMeta: {
    fontSize: 11,
    color: PARENT_COLORS.textMuted,
    marginTop: 8,
    fontWeight: '600',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
    marginBottom: 10,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickCard: {
    width: '48.4%',
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
  },
  quickIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
  },
  quickSub: {
    fontSize: 12,
    color: PARENT_COLORS.textMuted,
    marginTop: 3,
    lineHeight: 16,
  },
});
