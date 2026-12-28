import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import {
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import { markAlertReadThunk, selectAlerts } from '../../store/slices/parentAlertsSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { ParentStackParamList } from '../../types/parent.types';

type Route = RouteProp<ParentStackParamList, 'NotificationDetails'>;
type Nav = NativeStackNavigationProp<ParentStackParamList>;

export function NotificationDetailsScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const alerts = useAppSelector(selectAlerts);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const alert = alerts.find((a) => a.id === route.params.alertId) || alerts[0];

  useEffect(() => {
    if (alert?.unread) {
      void dispatch(
        markAlertReadThunk({ uiId: alert.id, backendId: alert.backendId })
      );
    }
  }, [alert?.backendId, alert?.id, alert?.unread, dispatch]);

  if (!alert) {
    return (
      <ParentScreenContainer>
        <ParentHeaderBar title={t('notificationDetailsTitle')} onBack={() => navigation.goBack()} />
      </ParentScreenContainer>
    );
  }

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('notificationDetailsTitle')} onBack={() => navigation.goBack()} />

      <View style={styles.card}>
        <ParentStatusBadge
          label={alert.category.toUpperCase()}
          tone={
            alert.severity === 'critical'
              ? 'error'
              : alert.severity === 'warning'
                ? 'warning'
                : 'info'
          }
        />

        <Text style={styles.title}>{alert.title}</Text>
        <Text style={styles.message}>{alert.message}</Text>

        <View style={styles.divider} />

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('eventTimeLabel')}</Text>
          <Text style={styles.metaValue}>{alert.eventTime}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('childLabel')}</Text>
          <Text style={styles.metaValue}>{alert.childName}</Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>{t('tripBusLabel')}</Text>
          <Text style={styles.metaValue}>
            {alert.tripLabel} • {alert.busCode}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <ParentButton
          title={t('openBusTracking')}
          icon="navigate"
          onPress={() => navigation.navigate('ParentTabs', { screen: 'TrackBus' })}
        />
        <ParentButton
          title={t('emergencyTitle')}
          icon="call-outline"
          variant="outline"
          onPress={() => navigation.navigate('EmergencyContacts')}
        />
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      marginBottom: 16,
    },
    title: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.heading,
      marginTop: 12,
    },
    message: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 21,
      marginTop: 8,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 16,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 12,
      paddingVertical: 5,
    },
    metaLabel: { fontSize: 13, color: colors.textMuted },
    metaValue: {
      flex: 1,
      textAlign: 'right',
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    actions: { gap: 10 },
  });
