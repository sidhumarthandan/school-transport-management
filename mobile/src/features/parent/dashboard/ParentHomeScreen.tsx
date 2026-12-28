import React, { useCallback, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../../store/authStore';
import {
  ActiveLeaveBanner,
  ChildSelectorBar,
  FreshnessBanner,
  LanguageToggle,
  ParentButton,
  ParentEmptyState,
  ParentScreenContainer,
  ParentStatusBadge,
  ThemeToggle,
} from '../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../hooks/useParentUi';
import { selectAlerts } from '../store/slices/parentAlertsSlice';
import { selectTodayConfirmedLeaveForSelectedChild } from '../store/slices/parentLeaveRequestsSlice';
import {
  fetchParentHome,
  selectEffectiveConnectivity,
  selectParentHomeStatus,
  selectSelectedChild,
} from '../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../theme/parentTheme';
import { ParentStackParamList } from '../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

export function ParentHomeScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const todayLeave = useAppSelector(selectTodayConfirmedLeaveForSelectedChild);
  const effectiveConnectivity = useAppSelector(selectEffectiveConnectivity);
  const alerts = useAppSelector(selectAlerts);
  const { loading, refreshing, error } = useAppSelector(selectParentHomeStatus);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const refresh = useCallback(() => {
    void dispatch(fetchParentHome({ schoolName: user?.schoolName || '', isRefresh: true }));
  }, [dispatch, user?.schoolName]);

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
      {/* Top Greeting, ThemeToggle & LanguageToggle */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <View style={styles.portalPill}>
            <Ionicons name="bus" size={12} color={colors.amber} />
            <Text style={styles.portalPillText}>{t('parentPortal')}</Text>
          </View>
          <Text style={styles.greetingText}>
            {t('greeting')}, {user?.fullName?.split(' ')[0] || 'Parent'}
          </Text>
          <Text style={styles.schoolSub} numberOfLines={1}>
            {user?.schoolName} • {user?.campusName}
          </Text>
        </View>
        <View style={styles.topActions}>
          <ThemeToggle compact />
          <LanguageToggle />
        </View>
      </View>

      <ChildSelectorBar />

      {selectedChild ? (
        <FreshnessBanner
          mode={effectiveConnectivity}
          lastUpdatedLabel={selectedChild.lastGpsAtLabel}
          showModePreview
        />
      ) : null}

      {selectedChild && todayLeave ? (
        <ActiveLeaveBanner
          leave={todayLeave}
          stopName={selectedChild.pickupStopName}
          onManage={() => navigation.navigate('Requests', { childId: selectedChild.id })}
        />
      ) : null}

      {loading && !selectedChild ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.brandAccent} />
        </View>
      ) : error && !selectedChild ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle" size={20} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <ParentButton title="Retry" onPress={refresh} variant="outline" />
        </View>
      ) : selectedChild ? (
        <>
          {/* Primary Hero Status Card */}
          <View style={styles.heroCard}>
            <View style={styles.heroHeaderRow}>
              <View style={styles.busBadge}>
                <Ionicons name="bus" size={15} color={colors.amberOn} />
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
                    color={latestAlert.severity === 'warning' ? colors.amberDark : colors.info}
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
              <View style={[styles.quickIcon, { backgroundColor: colors.brandSoftBg }]}>
                <Ionicons name="id-card-outline" size={22} color={colors.heading} />
              </View>
              <Text style={styles.quickTitle}>{t('actionTransportDetails')}</Text>
              <Text style={styles.quickSub}>{t('actionTransportSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('AttendanceHistory', { childId: selectedChild.id })}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: colors.successBg }]}>
                <Ionicons name="checkmark-done-circle-outline" size={22} color={colors.success} />
              </View>
              <Text style={styles.quickTitle}>{t('actionAttendance')}</Text>
              <Text style={styles.quickSub}>{t('actionAttendanceSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Requests', { childId: selectedChild.id })}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: colors.amberBg }]}>
                <Ionicons name="calendar-outline" size={22} color={colors.amberDark} />
              </View>
              <Text style={styles.quickTitle}>{t('actionRequests')}</Text>
              <Text style={styles.quickSub}>{t('actionRequestsSub')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('EmergencyContacts')}
              style={styles.quickCard}
            >
              <View style={[styles.quickIcon, { backgroundColor: colors.errorBg }]}>
                <Ionicons name="call-outline" size={22} color={colors.error} />
              </View>
              <Text style={styles.quickTitle}>{t('actionEmergency')}</Text>
              <Text style={styles.quickSub}>{t('actionEmergencySub')}</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          <ParentEmptyState
            icon="school-outline"
            title={t('noChildrenTitle')}
            body={t('noChildrenBody')}
            actionLabel={t('refreshCta')}
            onAction={refresh}
          />
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('EmergencyContacts')}
            style={[styles.quickCard, { width: '100%' }]}
          >
            <View style={[styles.quickIcon, { backgroundColor: colors.errorBg }]}>
              <Ionicons name="call-outline" size={22} color={colors.error} />
            </View>
            <Text style={styles.quickTitle}>{t('actionEmergency')}</Text>
            <Text style={styles.quickSub}>{t('actionEmergencySub')}</Text>
          </TouchableOpacity>
        </>
      )}
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    topRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 14,
    },
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    portalPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      backgroundColor: colors.heroBg,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: PARENT_RADIUS.pill,
      marginBottom: 6,
    },
    portalPillText: {
      color: colors.heroText,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    greetingText: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.heading,
    },
    schoolSub: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    centerState: { paddingVertical: 48, alignItems: 'center' },
    errorCard: {
      backgroundColor: colors.errorBg,
      borderColor: colors.errorBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.md,
      padding: 16,
      gap: 10,
    },
    errorText: { color: colors.error, fontSize: 13, fontWeight: '600' },

    heroCard: {
      backgroundColor: colors.heroBg,
      borderWidth: 1,
      borderColor: colors.heroBorder,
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
      backgroundColor: colors.amber,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: PARENT_RADIUS.pill,
    },
    busBadgeText: {
      color: colors.amberOn,
      fontSize: 12,
      fontWeight: '800',
    },
    heroHeadline: {
      color: colors.heroText,
      fontSize: 18,
      fontWeight: '800',
      marginTop: 12,
    },
    heroRouteSub: {
      color: colors.heroSubText,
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
      backgroundColor: colors.heroTileBg,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
    },
    metricLabel: {
      color: colors.heroLabelText,
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
    },
    metricValue: {
      color: colors.heroText,
      fontSize: 14,
      fontWeight: '700',
      marginTop: 4,
    },
    metricSub: {
      color: colors.heroSubText,
      fontSize: 11,
      marginTop: 6,
      fontWeight: '600',
    },
    heroActions: {
      flexDirection: 'row',
      gap: 10,
    },

    alertCard: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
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
      color: colors.heading,
      textTransform: 'uppercase',
    },
    viewAllLink: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.info,
    },
    alertHeadline: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
    },
    alertBody: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 18,
    },
    alertMeta: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 8,
      fontWeight: '600',
    },

    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.heading,
      marginBottom: 10,
    },
    quickGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    quickCard: {
      width: '48.4%',
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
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
      color: colors.heading,
    },
    quickSub: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 3,
      lineHeight: 16,
    },
  });
