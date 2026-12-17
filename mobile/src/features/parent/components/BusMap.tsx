import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useParent } from '../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../theme/parentTheme';
import { ConnectivityMode, RouteStopItem } from '../types/parent.types';
import { ParentStatusBadge } from './ParentPrimitives';

interface BusMapProps {
  stops: RouteStopItem[];
  busNumber: string;
  progressPercent: number;
  mode: ConnectivityMode;
  lastUpdatedLabel: string;
}

export function BusMap({
  stops,
  busNumber,
  progressPercent,
  mode,
  lastUpdatedLabel,
}: BusMapProps) {
  const { t } = useParent();
  const clamped = Math.max(8, Math.min(92, progressPercent));

  if (mode === 'offline') {
    return (
      <View style={styles.offlineCard}>
        <View style={styles.offlineTop}>
          <View style={styles.offlineIconCircle}>
            <Ionicons name="map-outline" size={24} color={PARENT_COLORS.navy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.offlineTitle}>{t('mapOfflineTitle')}</Text>
            <Text style={styles.offlineSub}>{t('mapOfflineSubtitle')}</Text>
          </View>
          <ParentStatusBadge label={t('scheduledLabel')} tone="warning" />
        </View>

        <View style={styles.cachedStrip}>
          {stops.map((stop, idx) => (
            <React.Fragment key={stop.id}>
              <View style={styles.cachedNode}>
                <View
                  style={[
                    styles.cachedDot,
                    stop.isYourStop && { backgroundColor: PARENT_COLORS.amber, borderColor: PARENT_COLORS.navy },
                    stop.isSchool && { backgroundColor: PARENT_COLORS.navy },
                  ]}
                />
                <Text style={styles.cachedStopName} numberOfLines={2}>
                  {stop.isYourStop ? `★ ${stop.name}` : stop.name}
                </Text>
                <Text style={styles.cachedTime}>{stop.scheduledTime}</Text>
              </View>
              {idx < stops.length - 1 ? <Text style={styles.arrow}>→</Text> : null}
            </React.Fragment>
          ))}
        </View>
      </View>
    );
  }

  const isStale = mode === 'stale';

  return (
    <View style={styles.mapCard}>
      {/* Stylized subtle map grid */}
      <View style={styles.gridLayer} pointerEvents="none">
        <View style={[styles.roadHorizontal, { top: '28%' }]} />
        <View style={[styles.roadHorizontal, { top: '68%' }]} />
        <View style={[styles.roadVertical, { left: '26%' }]} />
        <View style={[styles.roadVertical, { left: '72%' }]} />
      </View>

      {/* Top overlay status */}
      <View style={styles.mapOverlayTop}>
        <ParentStatusBadge
          dot
          label={isStale ? `${t('gpsStale')} • ${lastUpdatedLabel}` : `${t('liveGps')} • ${lastUpdatedLabel}`}
          tone={isStale ? 'warning' : 'success'}
        />
        <View style={styles.busChip}>
          <Ionicons name="bus" size={14} color={PARENT_COLORS.amber} />
          <Text style={styles.busChipText}>{busNumber}</Text>
        </View>
      </View>

      {/* Route Track & Stops */}
      <View style={styles.routeStage}>
        <View style={styles.trackBg} />
        <View
          style={[
            styles.trackActive,
            {
              width: `${clamped}%`,
              backgroundColor: isStale ? PARENT_COLORS.amber : PARENT_COLORS.success,
            },
          ]}
        />

        {/* Bus marker */}
        <View
          style={[
            styles.busMarkerWrap,
            { left: `${clamped}%` },
          ]}
        >
          <View
            style={[
              styles.busMarker,
              {
                backgroundColor: isStale ? PARENT_COLORS.amber : PARENT_COLORS.navy,
                borderColor: isStale ? PARENT_COLORS.amberDark : PARENT_COLORS.success,
              },
            ]}
          >
            <Ionicons name="bus" size={16} color={PARENT_COLORS.white} />
          </View>
          <Text style={styles.markerTag}>
            {isStale ? t('lastKnownLabel') : busNumber}
          </Text>
        </View>

        {/* Stop nodes */}
        <View style={styles.stopsRow}>
          {stops.map((stop) => (
            <View key={stop.id} style={styles.stopCol}>
              <View
                style={[
                  styles.stopNode,
                  stop.state === 'completed' && styles.stopNodeDone,
                  stop.isYourStop && styles.stopNodeYours,
                  stop.isSchool && styles.stopNodeSchool,
                ]}
              >
                {stop.isYourStop ? (
                  <Ionicons name="star" size={10} color={PARENT_COLORS.navy} />
                ) : stop.isSchool ? (
                  <Ionicons name="school" size={10} color={PARENT_COLORS.white} />
                ) : null}
              </View>
              <Text style={styles.stopCaption} numberOfLines={2}>
                {stop.isYourStop ? `★ ${stop.name}` : stop.name}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapCard: {
    backgroundColor: '#EBF2F7',
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    padding: 14,
    minHeight: 200,
    justifyContent: 'space-between',
    overflow: 'hidden',
    marginBottom: 14,
  },
  gridLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  roadHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  roadVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 10,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  mapOverlayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  busChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: PARENT_COLORS.navy,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: PARENT_RADIUS.pill,
  },
  busChipText: {
    color: PARENT_COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },

  routeStage: {
    marginTop: 34,
    marginBottom: 6,
    position: 'relative',
  },
  trackBg: {
    position: 'absolute',
    top: 9,
    left: 14,
    right: 14,
    height: 5,
    borderRadius: 99,
    backgroundColor: '#CBD5E1',
  },
  trackActive: {
    position: 'absolute',
    top: 9,
    left: 14,
    height: 5,
    borderRadius: 99,
  },
  busMarkerWrap: {
    position: 'absolute',
    top: -32,
    marginLeft: -22,
    alignItems: 'center',
    zIndex: 10,
  },
  busMarker: {
    width: 34,
    height: 34,
    borderRadius: 99,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerTag: {
    marginTop: 2,
    backgroundColor: PARENT_COLORS.navy,
    color: PARENT_COLORS.white,
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },

  stopsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  stopCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  stopNode: {
    width: 22,
    height: 22,
    borderRadius: 99,
    backgroundColor: PARENT_COLORS.surface,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopNodeDone: {
    borderColor: PARENT_COLORS.success,
    backgroundColor: PARENT_COLORS.successBg,
  },
  stopNodeYours: {
    backgroundColor: PARENT_COLORS.amber,
    borderColor: PARENT_COLORS.navy,
  },
  stopNodeSchool: {
    backgroundColor: PARENT_COLORS.navy,
    borderColor: PARENT_COLORS.navy,
  },
  stopCaption: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: '700',
    color: PARENT_COLORS.navy,
    textAlign: 'center',
  },

  offlineCard: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1.5,
    borderColor: PARENT_COLORS.amber,
    padding: 14,
    marginBottom: 14,
    gap: 14,
  },
  offlineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  offlineIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: PARENT_COLORS.mutedSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
  },
  offlineSub: {
    fontSize: 12,
    color: PARENT_COLORS.textSecondary,
    marginTop: 2,
  },
  cachedStrip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    backgroundColor: PARENT_COLORS.mutedSurface,
    borderRadius: PARENT_RADIUS.md,
    padding: 10,
    gap: 4,
  },
  cachedNode: { flex: 1, alignItems: 'center' },
  cachedDot: {
    width: 12,
    height: 12,
    borderRadius: 99,
    backgroundColor: PARENT_COLORS.surface,
    borderWidth: 2,
    borderColor: PARENT_COLORS.textMuted,
    marginBottom: 4,
  },
  cachedStopName: {
    fontSize: 10,
    fontWeight: '700',
    color: PARENT_COLORS.navy,
    textAlign: 'center',
  },
  cachedTime: {
    fontSize: 10,
    color: PARENT_COLORS.textMuted,
    marginTop: 2,
  },
  arrow: {
    color: PARENT_COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
});
