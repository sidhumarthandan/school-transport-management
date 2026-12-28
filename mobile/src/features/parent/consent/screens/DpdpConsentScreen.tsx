import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import { useAuth } from '../../../../store/authStore';
import {
  LanguageToggle,
  ParentButton,
  ParentScreenContainer,
  ParentStatusBadge,
  ThemeToggle,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  acceptDpdpConsentThunk,
  fetchDpdpConsent,
  selectConsentError,
  selectConsentState,
  selectConsentSubmitting,
} from '../../store/slices/parentConsentSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';

export function DpdpConsentScreen() {
  const dispatch = useAppDispatch();
  const { user, logout } = useAuth();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const consent = useAppSelector(selectConsentState);
  const consentSubmitting = useAppSelector(selectConsentSubmitting);
  const consentError = useAppSelector(selectConsentError);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [confirmed, setConfirmed] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const scopeItems: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    subtitle: string;
  }[] = [
    {
      icon: 'bus-outline',
      title: t('dpdpPurposeTrackingTitle'),
      subtitle: t('dpdpPurposeTrackingSub'),
    },
    {
      icon: 'checkmark-done-circle-outline',
      title: t('dpdpPurposeAttendanceTitle'),
      subtitle: t('dpdpPurposeAttendanceSub'),
    },
    {
      icon: 'notifications-outline',
      title: t('dpdpPurposeAlertsTitle'),
      subtitle: t('dpdpPurposeAlertsSub'),
    },
  ];

  const handleAccept = async () => {
    setLocalError(null);
    if (!confirmed) {
      setLocalError(t('dpdpErrorConfirm'));
      return;
    }

    try {
      await dispatch(
        acceptDpdpConsentThunk({
          userId: user?.id,
          payload: {
            allowLiveTracking: true,
            allowAttendanceAlerts: true,
            allowNotifications: true,
            consentVersion: consent?.currentVersion,
          },
        })
      ).unwrap();
    } catch {
      // Error surfaced via consentError
    }
  };

  const displayError = localError || consentError;

  return (
    <ParentScreenContainer>
      <View style={styles.topActions}>
        <ParentStatusBadge label={t('dpdpBadge')} tone="warning" />
        <View style={styles.toggles}>
          <ThemeToggle compact />
          <LanguageToggle />
        </View>
      </View>

      {/* Hero Consent Notice */}
      <View style={styles.heroCard}>
        <View style={styles.shieldCircle}>
          <Ionicons name="shield-checkmark" size={28} color={colors.amber} />
        </View>
        <Text style={styles.title}>{t('dpdpTitle')}</Text>
        <Text style={styles.subtitle}>{t('dpdpSubtitle')}</Text>
        {user?.schoolName ? (
          <Text style={styles.schoolMeta}>
            {user.schoolName}
            {user.campusName ? ` • ${user.campusName}` : ''}
          </Text>
        ) : null}
      </View>

      {/* Data Usage Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('dpdpDataUsageTitle')}</Text>
        <Text style={styles.cardBody}>{t('dpdpDataUsageBody')}</Text>
      </View>

      {/* Clean Purpose Bullet List */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('consentPurposesTitle')}</Text>
        {scopeItems.map((item, idx) => (
          <View
            key={item.title}
            style={[styles.purposeRow, idx > 0 && styles.rowBorder]}
          >
            <View style={styles.purposeIcon}>
              <Ionicons name={item.icon} size={18} color={colors.amberDark} />
            </View>
            <View style={styles.purposeCopy}>
              <Text style={styles.purposeTitle}>{item.title}</Text>
              <Text style={styles.purposeSub}>{item.subtitle}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Grievance & Rights Card */}
      <View style={styles.infoCard}>
        <Ionicons name="information-circle-outline" size={18} color={colors.info} />
        <View style={{ flex: 1, gap: 4 }}>
          {consent?.grievancePhone ? (
            <Text style={styles.infoText}>
              {t('dpdpGrievanceLabel')}: {consent.grievancePhone}
            </Text>
          ) : null}
          <Text style={styles.infoSub}>{t('dpdpRightsNote')}</Text>
        </View>
      </View>

      {/* Explicit Unchecked Guardian Confirmation */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          setLocalError(null);
          setConfirmed((prev) => !prev);
        }}
        style={[
          styles.confirmBox,
          confirmed && { borderColor: colors.success, backgroundColor: colors.successBg },
        ]}
      >
        <View
          style={[
            styles.checkbox,
            confirmed && { backgroundColor: colors.success, borderColor: colors.success },
          ]}
        >
          {confirmed ? <Ionicons name="checkmark" size={15} color={colors.white} /> : null}
        </View>
        <Text style={styles.confirmText}>{t('dpdpConfirmCheckbox')}</Text>
      </TouchableOpacity>

      {displayError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={18} color={colors.error} />
          <Text style={styles.errorText}>{displayError}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <ParentButton
          title={t('dpdpAcceptCta')}
          icon="shield-checkmark-outline"
          variant="accent"
          loading={consentSubmitting}
          onPress={handleAccept}
        />

        {consentError ? (
          <ParentButton
            title={t('refreshCta')}
            icon="refresh-outline"
            variant="outline"
            onPress={() => void dispatch(fetchDpdpConsent(user?.id))}
          />
        ) : null}

        <ParentButton
          title={t('signOut')}
          icon="log-out-outline"
          variant="ghost"
          onPress={logout}
        />
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 14,
      flexWrap: 'wrap',
    },
    toggles: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    heroCard: {
      backgroundColor: colors.heroBg,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      borderRadius: PARENT_RADIUS.xl,
      padding: 18,
      marginBottom: 14,
      gap: 8,
    },
    shieldCircle: {
      width: 50,
      height: 50,
      borderRadius: 14,
      backgroundColor: `${colors.amber}22`,
      borderWidth: 1,
      borderColor: `${colors.amber}55`,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 2,
    },
    title: {
      fontSize: 21,
      fontWeight: '800',
      color: colors.heroText,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.heroSubText,
    },
    schoolMeta: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.amber,
      marginTop: 2,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      marginBottom: 14,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.heading,
      marginBottom: 6,
    },
    cardBody: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
    },
    purposeRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 8,
    },
    rowBorder: {
      borderTopWidth: 1,
      borderTopColor: colors.mutedSurface,
      marginTop: 4,
      paddingTop: 12,
    },
    purposeIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.amberBg,
      borderWidth: 1,
      borderColor: colors.amberBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    purposeCopy: { flex: 1 },
    purposeTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    purposeSub: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: 2,
      lineHeight: 17,
    },
    infoCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.infoBg,
      borderColor: colors.infoBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
      marginBottom: 14,
    },
    infoText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.heading,
    },
    infoSub: {
      fontSize: 12,
      color: colors.textSecondary,
      lineHeight: 17,
    },
    confirmBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: PARENT_RADIUS.md,
      padding: 14,
      marginBottom: 14,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 6,
      borderWidth: 2,
      borderColor: colors.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    confirmText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      lineHeight: 19,
    },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.errorBg,
      borderWidth: 1,
      borderColor: colors.errorBorder,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
      marginBottom: 14,
    },
    errorText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '600',
      color: colors.error,
    },
    actions: {
      gap: 10,
      marginBottom: 12,
    },
  });
