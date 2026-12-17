import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../../theme/parentTheme';
import { AlertCategory, ParentStackParamList } from '../../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

const CATEGORY_ICON: Record<AlertCategory, keyof typeof Ionicons.glyphMap> = {
  approaching: 'navigate-circle-outline',
  boarding: 'checkmark-circle-outline',
  trip: 'bus-outline',
  delay: 'time-outline',
  emergency: 'warning-outline',
};

export function AlertsScreen() {
  const navigation = useNavigation<Nav>();
  const { t, alerts, unreadAlertsCount, markAlertRead, refreshing, refresh } = useParent();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visibleAlerts = useMemo(
    () => (filter === 'unread' ? alerts.filter((a) => a.unread) : alerts),
    [alerts, filter]
  );

  return (
    <ParentScreenContainer refreshing={refreshing} onRefresh={refresh}>
      <ParentHeaderBar title={t('alertsTitle')} />

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          onPress={() => setFilter('all')}
          style={[styles.filterPill, filter === 'all' && styles.filterPillActive]}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
            {t('filterAll')} ({alerts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setFilter('unread')}
          style={[styles.filterPill, filter === 'unread' && styles.filterPillActive]}
        >
          <Text style={[styles.filterText, filter === 'unread' && styles.filterTextActive]}>
            {t('filterUnread')} ({unreadAlertsCount})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.list}>
        {visibleAlerts.map((alert) => {
          const iconBg =
            alert.severity === 'critical'
              ? PARENT_COLORS.errorBg
              : alert.severity === 'warning'
                ? PARENT_COLORS.amberBg
                : PARENT_COLORS.infoBg;
          const iconColor =
            alert.severity === 'critical'
              ? PARENT_COLORS.error
              : alert.severity === 'warning'
                ? PARENT_COLORS.amberDark
                : PARENT_COLORS.info;

          return (
            <TouchableOpacity
              key={alert.id}
              activeOpacity={0.85}
              onPress={() => {
                markAlertRead(alert.id);
                navigation.navigate('NotificationDetails', { alertId: alert.id });
              }}
              style={[styles.alertCard, alert.unread && styles.alertCardUnread]}
            >
              <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
                <Ionicons name={CATEGORY_ICON[alert.category]} size={22} color={iconColor} />
              </View>

              <View style={{ flex: 1 }}>
                <View style={styles.cardTop}>
                  <ParentStatusBadge label={alert.childName} tone="navy" />
                  <View style={styles.timeRow}>
                    {alert.unread ? <View style={styles.unreadDot} /> : null}
                    <Text style={styles.timeText}>{alert.eventTime}</Text>
                  </View>
                </View>

                <Text style={styles.titleText}>{alert.title}</Text>
                <Text style={styles.messageText} numberOfLines={2}>
                  {alert.message}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        {visibleAlerts.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="notifications-off-outline" size={28} color={PARENT_COLORS.textMuted} />
            <Text style={styles.emptyText}>No unread alerts right now.</Text>
          </View>
        ) : null}
      </View>
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: PARENT_RADIUS.pill,
    backgroundColor: PARENT_COLORS.surface,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
  },
  filterPillActive: {
    backgroundColor: PARENT_COLORS.navy,
    borderColor: PARENT_COLORS.navy,
  },
  filterText: { fontSize: 13, fontWeight: '700', color: PARENT_COLORS.textSecondary },
  filterTextActive: { color: PARENT_COLORS.white },
  list: { gap: 10 },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
  },
  alertCardUnread: {
    borderColor: PARENT_COLORS.navy,
    backgroundColor: '#FFFFFF',
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: PARENT_COLORS.amber,
  },
  timeText: { fontSize: 11, color: PARENT_COLORS.textMuted, fontWeight: '600' },
  titleText: { fontSize: 15, fontWeight: '800', color: PARENT_COLORS.navy },
  messageText: {
    fontSize: 13,
    color: PARENT_COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: { fontSize: 14, color: PARENT_COLORS.textMuted, fontWeight: '600' },
});
