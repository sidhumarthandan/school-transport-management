import React, { useMemo } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { useAuth } from '../../../../store/authStore';
import {
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  fetchDpdpConsent,
  selectConsentError,
  selectConsentState,
  selectConsentSubmitting,
  withdrawDpdpConsentThunk,
} from '../../store/slices/parentConsentSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';

function formatTimestamp(iso: string | null): string {
  if (!iso) return '--';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
}

export function SecurityConsentScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const consent = useAppSelector(selectConsentState);
  const consentSubmitting = useAppSelector(selectConsentSubmitting);
  const consentError = useAppSelector(selectConsentError);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const statusTone =
    consent?.status === 'accepted'
      ? 'success'
      : consent?.status === 'withdrawn'
        ? 'error'
        : 'warning';

  const statusLabel =
    consent?.status === 'accepted'
      ? t('consentAcceptedBadge')
      : consent?.status === 'withdrawn'
        ? t('consentWithdrawnBadge')
        : t('consentPendingBadge');

  const handleWithdraw = () => {
    const runWithdraw = () => {
      void dispatch(withdrawDpdpConsentThunk({ userId: user?.id }));
    };

    if (Platform.OS === 'web') {
      runWithdraw();
      return;
    }

    Alert.alert(t('consentWithdrawConfirmTitle'), t('consentWithdrawConfirmBody'), [
      { text: t('consentCancelBtn'), style: 'cancel' },
      {
        text: t('consentWithdrawConfirmBtn'),
        style: 'destructive',
        onPress: runWithdraw,
      },
    ]);
  };

  return (
    <ParentScreenContainer onRefresh={() => void dispatch(fetchDpdpConsent(user?.id))}>
      <ParentHeaderBar title={t('securityConsentTitle')} onBack={() => navigation.goBack()} />

      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <ParentStatusBadge label={t('dpdpBadge')} tone="info" />
          <ParentStatusBadge dot label={statusLabel} tone={statusTone} />
        </View>
        <Text style={styles.heroTitle}>{t('dpdpTitle')}</Text>
        <Text style={styles.heroSub}>{t('dpdpDataUsageBody')}</Text>

        <View style={styles.metaGrid}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>{t('consentVersionLabel')}</Text>
            <Text style={styles.metaValue}>v{consent?.consentVersion || '2025.1'}</Text>
          </View>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>{t('consentGrantedAtLabel')}</Text>
            <Text style={styles.metaValue}>{formatTimestamp(consent?.acceptedAt ?? null)}</Text>
          </View>
        </View>
      </View>

      {/* Purposes */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('consentPurposesTitle')}</Text>
        <PurposeRow
          label={t('dpdpPurposeTrackingTitle')}
          enabled={consent?.status === 'accepted'}
          colors={colors}
          styles={styles}
        />
        <PurposeRow
          label={t('dpdpPurposeAttendanceTitle')}
          enabled={consent?.status === 'accepted'}
          colors={colors}
          styles={styles}
        />
        <PurposeRow
          label={t('dpdpPurposeAlertsTitle')}
          enabled={consent?.status === 'accepted'}
          colors={colors}
          styles={styles}
        />
      </View>

      {/* Grievance Contact */}
      {consent?.grievancePhone ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('dpdpGrievanceLabel')}</Text>
          <Text style={styles.grievanceText}>
            {consent.schoolName} • {consent.grievancePhone}
          </Text>
        </View>
      ) : null}

      {/* Audit History */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('consentAuditTitle')}</Text>
        {(consent?.history || []).length === 0 ? (
          <Text style={styles.emptyLog}>No consent activity logged yet.</Text>
        ) : (
          consent!.history.map((item) => (
            <View key={item.id} style={styles.logRow}>
              <ParentStatusBadge
                label={item.action.toUpperCase()}
                tone={item.action === 'accepted' ? 'success' : 'error'}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.logTitle}>
                  v{item.consentVersion} • {formatTimestamp(item.createdAt)}
                </Text>
                {item.details ? <Text style={styles.logDetails}>{item.details}</Text> : null}
              </View>
            </View>
          ))
        )}
      </View>

      {consentError ? <Text style={styles.errorText}>{consentError}</Text> : null}

      {consent?.status === 'accepted' ? (
        <ParentButton
          title={t('consentWithdrawCta')}
          icon="close-circle-outline"
          variant="danger"
          loading={consentSubmitting}
          onPress={handleWithdraw}
        />
      ) : null}
    </ParentScreenContainer>
  );
}

function PurposeRow({
  label,
  enabled,
  colors,
  styles,
}: {
  label: string;
  enabled: boolean;
  colors: ParentColors;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.purposeRow}>
      <Ionicons
        name={enabled ? 'checkmark-circle' : 'close-circle'}
        size={18}
        color={enabled ? colors.success : colors.textMuted}
      />
      <Text style={styles.purposeText}>{label}</Text>
    </View>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    heroCard: {
      backgroundColor: colors.heroBg,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      borderRadius: PARENT_RADIUS.xl,
      padding: 16,
      marginBottom: 14,
      gap: 10,
    },
    heroTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
    },
    heroTitle: {
      fontSize: 19,
      fontWeight: '800',
      color: colors.heroText,
    },
    heroSub: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.heroSubText,
    },
    metaGrid: {
      flexDirection: 'row',
      gap: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: `${colors.heroBorder}88`,
    },
    metaItem: { flex: 1 },
    metaLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.heroSubText,
    },
    metaValue: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.heroText,
      marginTop: 2,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      marginBottom: 14,
      gap: 10,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.heading,
    },
    purposeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    purposeText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
    },
    grievanceText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    emptyLog: {
      fontSize: 13,
      color: colors.textMuted,
    },
    logRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.mutedSurface,
    },
    logTitle: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.text,
    },
    logDetails: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
    },
    errorText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.error,
      marginBottom: 10,
    },
  });
