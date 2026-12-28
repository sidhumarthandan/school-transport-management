import React, { useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import {
  ChildSelectorBar,
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  cancelLeaveRequestThunk,
  fetchLeaveRequests,
  selectLeaveRequests,
  selectLeaveRequestsMeta,
} from '../../store/slices/parentLeaveRequestsSlice';
import {
  cancelStopChangeRequestThunk,
  fetchStopChangeRequests,
  selectStopChangeMeta,
  selectStopChangeRequests,
} from '../../store/slices/parentStopChangeSlice';
import { selectSelectedChild } from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { ParentStackParamList, RequestStatus } from '../../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

function statusTone(status: RequestStatus) {
  switch (status) {
    case 'CONFIRMED':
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
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const leaveRequests = useAppSelector(selectLeaveRequests);
  const stopChangeRequests = useAppSelector(selectStopChangeRequests);
  const leaveMeta = useAppSelector(selectLeaveRequestsMeta);
  const stopChangeMeta = useAppSelector(selectStopChangeMeta);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const loading = leaveMeta.loading || stopChangeMeta.loading;
  const cancellingId = leaveMeta.cancellingId || stopChangeMeta.cancellingId;
  const error = leaveMeta.error || stopChangeMeta.error;

  const refreshRequests = useCallback(() => {
    void dispatch(fetchLeaveRequests(undefined));
    void dispatch(fetchStopChangeRequests(undefined));
  }, [dispatch]);

  useEffect(() => {
    refreshRequests();
  }, [refreshRequests]);

  const requests = useMemo(
    () =>
      [...stopChangeRequests, ...leaveRequests].sort((a, b) =>
        (b.createdAtLabel || '').localeCompare(a.createdAtLabel || '')
      ),
    [stopChangeRequests, leaveRequests]
  );

  const visibleRequests = useMemo(
    () =>
      selectedChild
        ? requests.filter((r) => r.childId === selectedChild.id)
        : requests,
    [requests, selectedChild]
  );

  return (
    <ParentScreenContainer refreshing={loading} onRefresh={refreshRequests}>
      <ParentHeaderBar title={t('requestsTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Action Buttons */}
      <View style={styles.actionsRow}>
        <View style={{ flex: 1 }}>
          <ParentButton
            title={t('leaveRequestBtn')}
            icon="calendar-outline"
            disabled={!selectedChild}
            onPress={() => navigation.navigate('LeaveRequest', { childId: selectedChild?.id })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <ParentButton
            title={t('stopChangeBtn')}
            icon="swap-horizontal-outline"
            variant="accent"
            disabled={!selectedChild}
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

            {req.status === 'PENDING' ||
            (req.type === 'leave' && req.status === 'CONFIRMED') ? (
              <View style={{ marginTop: 6 }}>
                <ParentButton
                  title={t('cancelRequest')}
                  variant="danger"
                  loading={cancellingId === req.id}
                  onPress={() => {
                    if (!req.backendId) return;
                    if (req.type === 'leave') {
                      void dispatch(
                        cancelLeaveRequestThunk({ uiId: req.id, backendId: req.backendId })
                      );
                    } else {
                      void dispatch(
                        cancelStopChangeRequestThunk({
                          uiId: req.id,
                          backendId: req.backendId,
                        })
                      );
                    }
                  }}
                />
              </View>
            ) : null}
          </View>
        ))}

        {visibleRequests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>{t('noRequestsText')}</Text>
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
    errorText: { fontSize: 13, fontWeight: '600', color: colors.error, marginBottom: 10 },
  });
