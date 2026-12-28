import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import {
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  fetchParentAlerts,
  markAlertReadThunk,
  markAllAlertsReadThunk,
  selectAlerts,
  selectAlertsMeta,
  selectUnreadAlertsCount,
} from '../../store/slices/parentAlertsSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { AlertCategory, ParentAlertItem, ParentStackParamList } from '../../types/parent.types';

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
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const alerts = useAppSelector(selectAlerts);
  const unreadAlertsCount = useAppSelector(selectUnreadAlertsCount);
  const { loading, markingAll, error } = useAppSelector(selectAlertsMeta);
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const refresh = useCallback(() => {
    void dispatch(fetchParentAlerts(undefined));
  }, [dispatch]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleMarkAlertRead = useCallback(
    (alert: ParentAlertItem) => {
      if (!alert.unread) return;
      void dispatch(
        markAlertReadThunk({ uiId: alert.id, backendId: alert.backendId })
      );
    },
    [dispatch]
  );

  const visibleAlerts = useMemo(
    () => (filter === 'unread' ? alerts.filter((a) => a.unread) : alerts),
    [alerts, filter]
  );

  return (
    <ParentScreenContainer refreshing={loading} onRefresh={refresh}>
      <ParentHeaderBar title={t('alertsTitle')} />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Filter Pills + Mark All Read */}
      <View style={styles.toolbarRow}>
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

        {unreadAlertsCount > 0 ? (
          <TouchableOpacity
            disabled={markingAll}
            onPress={() => void dispatch(markAllAlertsReadThunk())}
          >
            <Text style={styles.markAllText}>{t('markAllRead')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.list}>
        {visibleAlerts.map((alert) => {
          const iconBg =
            alert.severity === 'critical'
              ? colors.errorBg
              : alert.severity === 'warning'
                ? colors.amberBg
                : colors.infoBg;
          const iconColor =
            alert.severity === 'critical'
              ? colors.error
              : alert.severity === 'warning'
                ? colors.amberDark
                : colors.info;

          return (
            <TouchableOpacity
              key={alert.id}
              activeOpacity={0.85}
              onPress={() => {
                handleMarkAlertRead(alert);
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
            <Ionicons name="notifications-off-outline" size={28} color={colors.textMuted} />
            <Text style={styles.emptyText}>
              {filter === 'unread' ? t('noAlertsEmpty') : t('noAlertsTitle')}
            </Text>
          </View>
        ) : null}
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    toolbarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 14,
    },
    filterRow: { flexDirection: 'row', gap: 8 },
    markAllText: { fontSize: 12, fontWeight: '700', color: colors.brandAccent },
    errorText: { fontSize: 13, fontWeight: '600', color: colors.error, marginBottom: 10 },
    filterPill: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: PARENT_RADIUS.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterPillActive: {
      backgroundColor: colors.amber,
      borderColor: colors.amber,
    },
    filterText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
    filterTextActive: { color: colors.amberOn },
    list: { gap: 10 },
    alertCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
    },
    alertCardUnread: {
      borderColor: colors.brandAccent,
      backgroundColor: colors.surfaceElevated,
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
      backgroundColor: colors.amber,
    },
    timeText: { fontSize: 11, color: colors.textMuted, fontWeight: '600' },
    titleText: { fontSize: 15, fontWeight: '800', color: colors.heading },
    messageText: {
      fontSize: 13,
      color: colors.textSecondary,
      marginTop: 3,
      lineHeight: 18,
    },
    emptyBox: {
      alignItems: 'center',
      paddingVertical: 40,
      gap: 8,
    },
    emptyText: { fontSize: 14, color: colors.textMuted, fontWeight: '600' },
  });
