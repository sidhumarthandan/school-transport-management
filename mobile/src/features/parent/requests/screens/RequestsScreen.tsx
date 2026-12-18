import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ChildSelectorBar,
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { ParentStackParamList, RequestStatus } from '../../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

function statusTone(status: RequestStatus) {
  switch (status) {
    case 'APPROVED':
      return 'success' as const;
    case 'REJECTED':
      return 'error' as const;
    case 'CANCELLED':
      return 'neutral' as const;
    default:
      return 'warning' as const;
  }
}

export function RequestsScreen() {
  const navigation = useNavigation<Nav>();
  const { t, colors, selectedChild, requests, cancelRequest } = useParent();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const visibleRequests = selectedChild
    ? requests.filter((r) => r.childId === selectedChild.id)
    : requests;

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('requestsTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

      {/* Action Buttons */}
      <View style={styles.actionsRow}>
        <View style={{ flex: 1 }}>
          <ParentButton
            title={t('leaveRequestBtn')}
            icon="calendar-outline"
            onPress={() => navigation.navigate('LeaveRequest', { childId: selectedChild?.id })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <ParentButton
            title={t('stopChangeBtn')}
            icon="swap-horizontal-outline"
            variant="accent"
            onPress={() => navigation.navigate('PickupDropChange', { childId: selectedChild?.id })}
          />
        </View>
      </View>

      {/* Request History */}
      <View style={styles.list}>
        {visibleRequests.map((req) => (
          <View key={req.id} style={styles.card}>
            <View style={styles.topRow}>
              <ParentStatusBadge
                label={req.type === 'leave' ? t('leaveRequestBtn') : t('stopChangeBtn')}
                tone="navy"
              />
              <ParentStatusBadge label={req.status} tone={statusTone(req.status)} />
            </View>

            <Text style={styles.title}>
              {req.dateLabel} • {req.tripsAffected}
            </Text>
            <Text style={styles.meta}>{req.childName}</Text>

            {req.temporaryStop ? (
              <Text style={styles.detailLine}>Stop: {req.temporaryStop}</Text>
            ) : null}
            {req.authorizedReceiver ? (
              <Text style={styles.detailLine}>Receiver: {req.authorizedReceiver}</Text>
            ) : null}
            <Text style={styles.reasonText}>{req.reason}</Text>

            {req.adminRemarks ? (
              <View style={styles.remarksBox}>
                <Text style={styles.remarksLabel}>{t('adminRemarks')}</Text>
                <Text style={styles.remarksBody}>{req.adminRemarks}</Text>
              </View>
            ) : null}

            {req.status === 'PENDING' ? (
              <View style={{ marginTop: 6 }}>
                <ParentButton
                  title={t('cancelRequest')}
                  variant="danger"
                  onPress={() => cancelRequest(req.id)}
                />
              </View>
            ) : null}
          </View>
        ))}

        {visibleRequests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No transport requests submitted yet.</Text>
          </View>
        ) : null}
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    actionsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    list: { gap: 12 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 6,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    title: { fontSize: 15, fontWeight: '800', color: colors.heading },
    meta: { fontSize: 12, fontWeight: '600', color: colors.textMuted },
    detailLine: { fontSize: 13, fontWeight: '700', color: colors.text },
    reasonText: { fontSize: 13, color: colors.textSecondary, lineHeight: 18 },
    remarksBox: {
      backgroundColor: colors.mutedSurface,
      borderRadius: PARENT_RADIUS.sm,
      padding: 10,
      marginTop: 4,
    },
    remarksLabel: { fontSize: 11, fontWeight: '800', color: colors.heading },
    remarksBody: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
    emptyBox: { paddingVertical: 32, alignItems: 'center' },
    emptyText: { fontSize: 14, color: colors.textMuted },
  });
