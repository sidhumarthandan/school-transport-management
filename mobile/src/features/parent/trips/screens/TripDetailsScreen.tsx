import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import {
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../../theme/parentTheme';

export function TripDetailsScreen() {
  const navigation = useNavigation();
  const { t, selectedChild } = useParent();

  if (!selectedChild) {
    return (
      <ParentScreenContainer>
        <ParentHeaderBar title={t('tripDetailsTitle')} onBack={() => navigation.goBack()} />
      </ParentScreenContainer>
    );
  }

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('tripDetailsTitle')} onBack={() => navigation.goBack()} />

      {/* Navy Trip Header Card */}
      <View style={styles.headerCard}>
        <View style={styles.badgeRow}>
          <ParentStatusBadge label={selectedChild.tripDirection} tone="warning" />
          <ParentStatusBadge
            dot
            label={selectedChild.tripStatus.replace('_', ' ').toUpperCase()}
            tone="success"
          />
        </View>
        <Text style={styles.routeName}>{selectedChild.routeName}</Text>
        <Text style={styles.routeCode}>
          Route {selectedChild.routeCode} • {selectedChild.busCode} ({selectedChild.registrationNumber})
        </Text>
      </View>

      {/* Bus & Crew Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('busCrewCard')}</Text>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>Bus</Text>
          <Text style={styles.kvValue}>
            {selectedChild.busCode} ({selectedChild.registrationNumber})
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>{t('driverLabel')}</Text>
          <Text style={styles.kvValue}>
            {selectedChild.driverName} • {selectedChild.driverPhoneMasked}
          </Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.kvLabel}>{t('attendantLabel')}</Text>
          <Text style={styles.kvValue}>
            {selectedChild.attendantName} • {selectedChild.attendantPhoneMasked}
          </Text>
        </View>
      </View>

      {/* Ordered Stop Progress */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('orderedStopProgress')}</Text>
        {selectedChild.stops.map((stop) => (
          <View key={stop.id} style={styles.stopLine}>
            <Ionicons
              name={
                stop.state === 'completed'
                  ? 'checkmark-circle'
                  : stop.state === 'current'
                    ? 'radio-button-on'
                    : 'ellipse-outline'
              }
              size={18}
              color={
                stop.state === 'completed'
                  ? PARENT_COLORS.success
                  : stop.state === 'current'
                    ? PARENT_COLORS.amber
                    : PARENT_COLORS.textMuted
              }
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.stopName}>
                {stop.order}. {stop.name} {stop.isYourStop ? `★ (${t('yourStopTag')})` : ''}
              </Text>
              <Text style={styles.stopMeta}>
                {t('scheduledLabel')}: {stop.scheduledTime}
                {stop.actualTime ? ` • Actual: ${stop.actualTime}` : ''}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {/* Recent Trip Events Feed */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('recentTripEvents')}</Text>
        {selectedChild.tripEvents.map((ev) => (
          <View key={ev.id} style={styles.eventItem}>
            <View style={styles.eventTop}>
              <Text style={styles.eventTitle}>{ev.title}</Text>
              <Text style={styles.eventTime}>{ev.time}</Text>
            </View>
            <Text style={styles.eventDesc}>{ev.description}</Text>
          </View>
        ))}
      </View>
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    backgroundColor: PARENT_COLORS.navy,
    borderRadius: PARENT_RADIUS.xl,
    padding: 16,
    marginBottom: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  routeName: {
    color: PARENT_COLORS.white,
    fontSize: 18,
    fontWeight: '800',
  },
  routeCode: {
    color: '#CBD5E1',
    fontSize: 13,
    marginTop: 4,
  },
  card: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
    marginBottom: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
    marginBottom: 2,
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  kvLabel: { fontSize: 13, color: PARENT_COLORS.textMuted },
  kvValue: { fontSize: 13, fontWeight: '700', color: PARENT_COLORS.text, textAlign: 'right', flex: 1 },
  stopLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  stopName: { fontSize: 14, fontWeight: '700', color: PARENT_COLORS.text },
  stopMeta: { fontSize: 12, color: PARENT_COLORS.textMuted, marginTop: 2 },
  eventItem: {
    backgroundColor: PARENT_COLORS.mutedSurface,
    borderRadius: PARENT_RADIUS.md,
    padding: 12,
  },
  eventTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  eventTitle: { fontSize: 13, fontWeight: '800', color: PARENT_COLORS.navy },
  eventTime: { fontSize: 11, fontWeight: '700', color: PARENT_COLORS.textMuted },
  eventDesc: { fontSize: 12, color: PARENT_COLORS.textSecondary, marginTop: 4, lineHeight: 17 },
});
