import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { useAuth } from '../../../../store/authStore';
import { BusMap } from '../../components/BusMap';
import {
  ActiveLeaveBanner,
  ChildSelectorBar,
  FreshnessBanner,
  ParentButton,
  ParentEmptyState,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import { selectTodayConfirmedLeaveForSelectedChild } from '../../store/slices/parentLeaveRequestsSlice';
import { selectConnectivityOverride } from '../../store/slices/parentPreferencesSlice';
import {
  fetchChildTracking,
  fetchParentHome,
  selectEffectiveConnectivity,
  selectIsSocketConnected,
  selectSelectedChild,
} from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { ParentStackParamList } from '../../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

export function LiveTrackingScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const todayLeave = useAppSelector(selectTodayConfirmedLeaveForSelectedChild);
  const connectivityOverride = useAppSelector(selectConnectivityOverride);
  const effectiveConnectivity = useAppSelector(selectEffectiveConnectivity);
  const isSocketConnected = useAppSelector(selectIsSocketConnected);
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [trackingRefreshing, setTrackingRefreshing] = useState(false);

  useEffect(() => {
    if (selectedChild?.id) {
      void dispatch(fetchChildTracking(selectedChild.id));
    }
  }, [dispatch, selectedChild?.id]);

  useEffect(() => {
    if (!selectedChild?.id || isSocketConnected || connectivityOverride === 'offline') {
      return;
    }

    const timer = setInterval(() => {
      void dispatch(fetchChildTracking(selectedChild.id));
    }, 4000);

    return () => {
      clearInterval(timer);
    };
  }, [dispatch, selectedChild?.id, isSocketConnected, connectivityOverride]);

  const handleRefresh = useCallback(async () => {
    setTrackingRefreshing(true);
    try {
      if (selectedChild?.id) {
        await dispatch(fetchChildTracking(selectedChild.id));
      } else {
        await dispatch(fetchParentHome({ schoolName: user?.schoolName || '', isRefresh: true }));
      }
    } finally {
      setTrackingRefreshing(false);
    }
  }, [dispatch, selectedChild?.id, user?.schoolName]);

  if (!selectedChild) {
    return (
      <ParentScreenContainer refreshing={trackingRefreshing} onRefresh={handleRefresh}>
        <ParentHeaderBar title={t('liveTrackingTitle')} />
        <ParentEmptyState
          icon="bus-outline"
          title={t('noTrackingTitle')}
          body={t('noTrackingBody')}
          actionLabel={t('refreshCta')}
          onAction={handleRefresh}
        />
      </ParentScreenContainer>
    );
  }

  const isOffline = effectiveConnectivity === 'offline';
  const isStale = effectiveConnectivity === 'stale';

  return (
    <ParentScreenContainer refreshing={trackingRefreshing} onRefresh={handleRefresh}>
      <ParentHeaderBar title={t('liveTrackingTitle')} />
      <ChildSelectorBar />

      <FreshnessBanner
        mode={effectiveConnectivity}
        lastUpdatedLabel={selectedChild.lastGpsAtLabel}
        showModePreview
      />

      {todayLeave ? (
        <ActiveLeaveBanner
          leave={todayLeave}
          stopName={selectedChild.pickupStopName}
          onManage={() => navigation.navigate('Requests', { childId: selectedChild.id })}
        />
      ) : null}

      <BusMap
        stops={selectedChild.stops}
        busNumber={selectedChild.busCode}
        progressPercent={selectedChild.progressPercent}
        mode={effectiveConnectivity}
        lastUpdatedLabel={selectedChild.lastGpsAtLabel}
        busLocation={selectedChild.busLocation}
        isSocketConnected={isSocketConnected}
      />

      {/* Assigned Stop Summary Card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryLabel}>{t('assignedStop')}</Text>
            <Text style={styles.summaryStop}>{selectedChild.pickupStopName}</Text>
          </View>
          <ParentStatusBadge
            label={
              isOffline
                ? `${t('scheduledLabel')} • ${selectedChild.morningPickupTime}`
                : isStale
                  ? `${t('lastKnownLabel')} • ${selectedChild.etaMinutes}m`
                  : `${t('liveEtaLabel')} • ${selectedChild.etaMinutes} mins`
            }
            tone={isOffline || isStale ? 'warning' : 'success'}
          />
        </View>

        <View style={styles.gpsMetaRow}>
          <Ionicons
            name={isOffline ? 'cloud-offline-outline' : 'radio-outline'}
            size={15}
            color={isOffline || isStale ? colors.amberDark : colors.success}
          />
          <Text style={styles.gpsMetaText}>
            {t('lastGpsUpdate')}: {selectedChild.lastGpsAtLabel}
          </Text>
        </View>
      </View>

      {/* Ordered Route Stops Timeline */}
      <View style={styles.timelineCard}>
        <Text style={styles.cardTitle}>{t('routeStopsTimeline')}</Text>
        {selectedChild.stops.map((stop, index) => {
          const isLast = index === selectedChild.stops.length - 1;
          const dotColor =
            stop.state === 'completed'
              ? colors.success
              : stop.state === 'current'
                ? colors.amber
                : colors.textMuted;

          return (
            <View key={stop.id} style={styles.stopRow}>
              <View style={styles.railCol}>
                <View style={[styles.railDot, { backgroundColor: dotColor }]} />
                {!isLast ? <View style={styles.railLine} /> : null}
              </View>

              <View style={styles.stopContent}>
                <View style={styles.stopTitleRow}>
                  <Text style={styles.stopName}>{stop.name}</Text>
                  {stop.isYourStop ? (
                    <View style={styles.yourStopPill}>
                      <Text style={styles.yourStopText}>★ {t('yourStopTag')}</Text>
                    </View>
                  ) : null}
                </View>
                {stop.landmark ? <Text style={styles.stopLandmark}>{stop.landmark}</Text> : null}
                <Text style={styles.stopTime}>
                  {t('scheduledLabel')}: {stop.scheduledTime}
                  {!isOffline && stop.actualTime ? ` • Actual: ${stop.actualTime}` : ''}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <ParentButton
        title={t('viewFullTripDetails')}
        icon="document-text-outline"
        onPress={() => navigation.navigate('TripDetails', { childId: selectedChild.id })}
      />
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    summaryCard: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 14,
    },
    summaryTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 10,
    },
    summaryLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
      textTransform: 'uppercase',
    },
    summaryStop: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.heading,
      marginTop: 3,
    },
    gpsMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.mutedSurface,
    },
    gpsMetaText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textSecondary,
    },

    timelineCard: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 16,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.heading,
      marginBottom: 14,
    },
    stopRow: { flexDirection: 'row', gap: 12 },
    railCol: { alignItems: 'center', width: 16 },
    railDot: { width: 12, height: 12, borderRadius: 99, marginTop: 4 },
    railLine: {
      width: 2,
      flex: 1,
      minHeight: 34,
      backgroundColor: colors.border,
      marginVertical: 3,
    },
    stopContent: { flex: 1, paddingBottom: 16 },
    stopTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
    },
    stopName: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    yourStopPill: {
      backgroundColor: colors.amberBg,
      borderColor: colors.amberBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    yourStopText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.amberDark,
    },
    stopLandmark: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    stopTime: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '600',
      marginTop: 3,
    },
  });
