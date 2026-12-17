import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { BusMap } from '../../components/BusMap';
import {
  ChildSelectorBar,
  FreshnessBanner,
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../../theme/parentTheme';
import { ParentStackParamList } from '../../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

export function LiveTrackingScreen() {
  const navigation = useNavigation<Nav>();
  const {
    t,
    selectedChild,
    effectiveConnectivity,
    refreshing,
    refresh,
  } = useParent();

  if (!selectedChild) {
    return (
      <ParentScreenContainer refreshing={refreshing} onRefresh={refresh}>
        <ParentHeaderBar title={t('liveTrackingTitle')} />
      </ParentScreenContainer>
    );
  }

  const isOffline = effectiveConnectivity === 'offline';
  const isStale = effectiveConnectivity === 'stale';

  return (
    <ParentScreenContainer refreshing={refreshing} onRefresh={refresh}>
      <ParentHeaderBar title={t('liveTrackingTitle')} />
      <ChildSelectorBar />

      <FreshnessBanner
        mode={effectiveConnectivity}
        lastUpdatedLabel={selectedChild.lastGpsAtLabel}
        showModePreview
      />

      <BusMap
        stops={selectedChild.stops}
        busNumber={selectedChild.busCode}
        progressPercent={selectedChild.progressPercent}
        mode={effectiveConnectivity}
        lastUpdatedLabel={selectedChild.lastGpsAtLabel}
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
            color={isOffline || isStale ? PARENT_COLORS.amberDark : PARENT_COLORS.success}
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
              ? PARENT_COLORS.success
              : stop.state === 'current'
                ? PARENT_COLORS.amber
                : PARENT_COLORS.textMuted;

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

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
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
    color: PARENT_COLORS.textMuted,
    textTransform: 'uppercase',
  },
  summaryStop: {
    fontSize: 16,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
    marginTop: 3,
  },
  gpsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PARENT_COLORS.mutedSurface,
  },
  gpsMetaText: {
    fontSize: 12,
    fontWeight: '600',
    color: PARENT_COLORS.textSecondary,
  },

  timelineCard: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
    marginBottom: 14,
  },
  stopRow: { flexDirection: 'row', gap: 12 },
  railCol: { alignItems: 'center', width: 16 },
  railDot: { width: 12, height: 12, borderRadius: 99, marginTop: 4 },
  railLine: {
    width: 2,
    flex: 1,
    minHeight: 34,
    backgroundColor: PARENT_COLORS.border,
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
    color: PARENT_COLORS.text,
  },
  yourStopPill: {
    backgroundColor: PARENT_COLORS.amberBg,
    borderColor: PARENT_COLORS.amberBorder,
    borderWidth: 1,
    borderRadius: PARENT_RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  yourStopText: {
    fontSize: 11,
    fontWeight: '800',
    color: PARENT_COLORS.amberDark,
  },
  stopLandmark: {
    fontSize: 12,
    color: PARENT_COLORS.textMuted,
    marginTop: 2,
  },
  stopTime: {
    fontSize: 12,
    color: PARENT_COLORS.textSecondary,
    fontWeight: '600',
    marginTop: 3,
  },
});
