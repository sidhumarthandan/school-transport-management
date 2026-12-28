import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  useParentTheme,
  useParentTranslation,
} from '../hooks/useParentUi';
import { PARENT_RADIUS, ParentColors } from '../theme/parentTheme';
import { BusLocationPoint, ConnectivityMode, RouteStopItem } from '../types/parent.types';
import { ParentStatusBadge } from './ParentPrimitives';

interface BusMapProps {
  stops: RouteStopItem[];
  busNumber: string;
  progressPercent: number;
  mode: ConnectivityMode;
  lastUpdatedLabel: string;
  busLocation?: BusLocationPoint | null;
  isSocketConnected?: boolean;
}

export function BusMap({
  stops,
  busNumber,
  progressPercent,
  mode,
  lastUpdatedLabel,
  busLocation,
  isSocketConnected = false,
}: BusMapProps) {
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const clamped = Math.max(8, Math.min(92, progressPercent));

  if (mode === 'offline') {
    return (
      <View style={styles.offlineCard}>
        <View style={styles.offlineTop}>
          <View style={styles.offlineIconCircle}>
            <Ionicons name="map-outline" size={24} color={colors.heading} />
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
                    stop.isYourStop && { backgroundColor: colors.amber, borderColor: colors.heading },
                    stop.isSchool && { backgroundColor: colors.primaryBtnBg },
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
          <Ionicons name="bus" size={14} color={colors.amber} />
          <Text style={styles.busChipText}>
            {busNumber}
            {busLocation ? ` • ${Math.round(busLocation.speedKmph)} km/h` : ''}
          </Text>
        </View>
      </View>

      {busLocation ? (
        <View style={styles.telemetryStrip}>
          <Text style={styles.telemetryText}>
            {isSocketConnected ? 'WS Live' : 'REST Sync'} •{' '}
            {busLocation.latitude.toFixed(4)}, {busLocation.longitude.toFixed(4)}
          </Text>
        </View>
      ) : null}

      {/* Route Track & Stops */}
      <View style={styles.routeStage}>
        <View style={styles.trackBg} />
        <View
          style={[
            styles.trackActive,
            {
              width: `${clamped}%`,
              backgroundColor: isStale ? colors.amber : colors.success,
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
                backgroundColor: isStale ? colors.amber : colors.heroBg,
                borderColor: isStale ? colors.amberDark : colors.success,
              },
            ]}
          >
            <Ionicons name="bus" size={16} color={colors.white} />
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
                  <Ionicons name="star" size={10} color={colors.amberOn} />
                ) : stop.isSchool ? (
                  <Ionicons name="school" size={10} color={colors.white} />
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

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    mapCard: {
      backgroundColor: colors.mapSurface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1.5,
      borderColor: colors.mapBorder,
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
      backgroundColor: colors.mapRoad,
    },
    roadVertical: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 10,
      backgroundColor: colors.mapRoad,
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
      backgroundColor: colors.heroBg,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: PARENT_RADIUS.pill,
    },
    busChipText: {
      color: colors.heroText,
      fontSize: 12,
      fontWeight: '800',
    },
    telemetryStrip: {
      alignSelf: 'flex-start',
      marginTop: 8,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.pill,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    telemetryText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textSecondary,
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
      backgroundColor: colors.mapTrack,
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
      backgroundColor: colors.heroBg,
      color: colors.heroText,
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
      backgroundColor: colors.surface,
      borderWidth: 2,
      borderColor: colors.mapNodeBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stopNodeDone: {
      borderColor: colors.success,
      backgroundColor: colors.successBg,
    },
    stopNodeYours: {
      backgroundColor: colors.amber,
      borderColor: colors.amberOn,
    },
    stopNodeSchool: {
      backgroundColor: colors.primaryBtnBg,
      borderColor: colors.primaryBtnBg,
    },
    stopCaption: {
      marginTop: 6,
      fontSize: 10,
      fontWeight: '700',
      color: colors.heading,
      textAlign: 'center',
    },

    offlineCard: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1.5,
      borderColor: colors.amber,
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
      backgroundColor: colors.mutedSurface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    offlineTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.heading,
    },
    offlineSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    cachedStrip: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      backgroundColor: colors.mutedSurface,
      borderRadius: PARENT_RADIUS.md,
      padding: 10,
      gap: 4,
    },
    cachedNode: { flex: 1, alignItems: 'center' },
    cachedDot: {
      width: 12,
      height: 12,
      borderRadius: 99,
      backgroundColor: colors.surface,
      borderWidth: 2,
      borderColor: colors.textMuted,
      marginBottom: 4,
    },
    cachedStopName: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.heading,
      textAlign: 'center',
    },
    cachedTime: {
      fontSize: 10,
      color: colors.textMuted,
      marginTop: 2,
    },
    arrow: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '800',
      marginTop: 2,
    },
  });
