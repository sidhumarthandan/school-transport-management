import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  useParentTheme,
  useParentTranslation,
} from '../hooks/useParentUi';
import {
  selectConsentState,
} from '../store/slices/parentConsentSlice';
import {
  selectConnectivityOverride,
  selectNotificationPrefs,
  setConnectivityOverride,
  setSelectedChildId,
  updateNotificationPrefsThunk,
} from '../store/slices/parentPreferencesSlice';
import {
  selectChildrenList,
  selectSelectedChild,
} from '../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../theme/parentTheme';
import {
  ConnectivityMode,
  ConnectivityOverride,
  TransportRequestItem,
} from '../types/parent.types';

export function ParentScreenContainer({
  children,
  refreshing,
  onRefresh,
  noScroll = false,
}: {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  noScroll?: boolean;
}) {
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {noScroll ? (
          <View style={[styles.flex, styles.canvas]}>{children}</View>
        ) : (
          <ScrollView
            style={styles.canvas}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              onRefresh ? (
                <RefreshControl
                  refreshing={Boolean(refreshing)}
                  onRefresh={onRefresh}
                  tintColor={colors.brandAccent}
                />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function ParentHeaderBar({
  title,
  onBack,
  showLanguageToggle = true,
}: {
  title: string;
  onBack?: () => void;
  showLanguageToggle?: boolean;
}) {
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.headerBar}>
      <View style={styles.headerLeft}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color={colors.heading} />
          </TouchableOpacity>
        ) : null}
        <Text style={styles.headerTitle} numberOfLines={2}>
          {title}
        </Text>
      </View>
      {showLanguageToggle ? <LanguageToggle /> : null}
    </View>
  );
}

export function ParentButton({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const palette = {
    primary: { bg: colors.primaryBtnBg, text: colors.primaryBtnText, border: colors.primaryBtnBg },
    accent: { bg: colors.amber, text: colors.amberOn, border: colors.amber },
    outline: { bg: colors.outlineBtnBg, text: colors.outlineBtnText, border: colors.outlineBtnBorder },
    ghost: { bg: 'transparent', text: colors.heading, border: 'transparent' },
    danger: { bg: colors.errorBg, text: colors.error, border: colors.errorBorder },
  }[variant];

  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.btn,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'ghost' ? 0 : 1,
        },
        isDisabled && { opacity: 0.6 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <View style={styles.btnInner}>
          {icon ? <Ionicons name={icon} size={18} color={palette.text} /> : null}
          <Text style={[styles.btnText, { color: palette.text }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

interface ParentInputProps extends TextInputProps {
  label: string;
  prefixBadge?: string;
  helperText?: string;
  errorText?: string;
  rightElement?: React.ReactNode;
}

export function ParentInput({
  label,
  prefixBadge,
  helperText,
  errorText,
  rightElement,
  style,
  ...props
}: ParentInputProps) {
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [focused, setFocused] = useState(false);

  const borderColor = errorText
    ? colors.error
    : focused
      ? colors.brandAccent
      : colors.border;

  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={[styles.inputBox, { borderColor }]}>
        {prefixBadge ? (
          <View style={styles.prefixBadge}>
            <Text style={styles.prefixText}>{prefixBadge}</Text>
          </View>
        ) : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, style]}
          {...props}
        />
        {rightElement}
      </View>
      {errorText ? (
        <Text style={styles.errorText}>{errorText}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

export function ParentStatusBadge({
  label,
  tone = 'info',
  dot = false,
}: {
  label: string;
  tone?: 'success' | 'warning' | 'error' | 'info' | 'navy' | 'neutral';
  dot?: boolean;
}) {
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const palette = {
    success: { bg: colors.successBg, text: colors.success, border: colors.successBorder },
    warning: { bg: colors.warningBg, text: colors.warning, border: colors.warningBorder },
    error: { bg: colors.errorBg, text: colors.error, border: colors.errorBorder },
    info: { bg: colors.infoBg, text: colors.info, border: colors.infoBorder },
    navy: { bg: colors.brandSoftBg, text: colors.heading, border: colors.brandSoftBorder },
    neutral: { bg: colors.mutedSurface, text: colors.textSecondary, border: colors.border },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {dot ? <View style={[styles.badgeDot, { backgroundColor: palette.text }]} /> : null}
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function ParentEmptyState({
  icon = 'bus-outline',
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIconWrap}>
        <Ionicons name={icon} size={28} color={colors.amberDark} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {actionLabel && onAction ? (
        <View style={styles.emptyAction}>
          <ParentButton title={actionLabel} icon="refresh-outline" variant="outline" onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

export function LanguageToggle() {
  const dispatch = useAppDispatch();
  const { language, setLanguage } = useParentTranslation();
  const { colors } = useParentTheme();
  const consent = useAppSelector(selectConsentState);
  const notificationPrefs = useAppSelector(selectNotificationPrefs);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const handleSelectLanguage = (nextLang: 'en' | 'ta') => {
    setLanguage(nextLang);
    if (consent && !consent.requiresConsent) {
      void dispatch(
        updateNotificationPrefsThunk({
          ...notificationPrefs,
          preferredLanguage: nextLang,
        })
      );
    }
  };

  return (
    <View style={styles.langToggle} accessibilityRole="radiogroup" accessibilityLabel="Language selector">
      <TouchableOpacity
        onPress={() => handleSelectLanguage('en')}
        style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
      >
        <Text style={[styles.langText, language === 'en' && styles.langTextActive]}>EN</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => handleSelectLanguage('ta')}
        style={[styles.langBtn, language === 'ta' && styles.langBtnActive]}
      >
        <Text style={[styles.langText, language === 'ta' && styles.langTextActive]}>தமிழ்</Text>
      </TouchableOpacity>
    </View>
  );
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { t } = useParentTranslation();
  const { themeMode, setThemeMode, colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (compact) {
    const isDark = themeMode === 'dark';
    return (
      <TouchableOpacity
        onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
        style={styles.compactThemeBtn}
        accessibilityRole="button"
        accessibilityLabel="Toggle dark mode"
      >
        <Ionicons
          name={isDark ? 'sunny' : 'moon'}
          size={15}
          color={isDark ? colors.amber : colors.heading}
        />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.langToggle} accessibilityRole="radiogroup" accessibilityLabel="Theme selector">
      <TouchableOpacity
        onPress={() => setThemeMode('light')}
        style={[styles.langBtn, styles.themeBtnRow, themeMode === 'light' && styles.langBtnActive]}
      >
        <Ionicons
          name="sunny-outline"
          size={13}
          color={themeMode === 'light' ? colors.amberOn : colors.textSecondary}
        />
        <Text style={[styles.langText, themeMode === 'light' && styles.langTextActive]}>
          {t('lightMode')}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setThemeMode('dark')}
        style={[styles.langBtn, styles.themeBtnRow, themeMode === 'dark' && styles.langBtnActive]}
      >
        <Ionicons
          name="moon-outline"
          size={13}
          color={themeMode === 'dark' ? colors.amberOn : colors.textSecondary}
        />
        <Text style={[styles.langText, themeMode === 'dark' && styles.langTextActive]}>
          {t('darkMode')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export function ChildSelectorBar() {
  const dispatch = useAppDispatch();
  const childrenList = useAppSelector(selectChildrenList);
  const selectedChild = useAppSelector(selectSelectedChild);
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (childrenList.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.childBarContent}
      style={styles.childBar}
    >
      {childrenList.map((child) => {
        const active = selectedChild?.id === child.id;
        const statusDotColor =
          child.boardingStatus === 'boarded'
            ? colors.success
            : child.boardingStatus === 'absent'
              ? colors.error
              : colors.amber;

        return (
          <TouchableOpacity
            key={child.id}
            activeOpacity={0.85}
            onPress={() => dispatch(setSelectedChildId(child.id))}
            style={[styles.childCard, active && styles.childCardActive]}
          >
            <View style={styles.childCardTop}>
              <View style={[styles.childStatusDot, { backgroundColor: statusDotColor }]} />
              <Text style={[styles.childCardName, active && styles.childCardNameActive]} numberOfLines={1}>
                {child.fullName}
              </Text>
            </View>
            <Text style={[styles.childCardMeta, active && styles.childCardMetaActive]} numberOfLines={1}>
              {child.gradeSection} • {child.busCode}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

export function FreshnessBanner({
  mode,
  lastUpdatedLabel,
  showModePreview = false,
}: {
  mode: ConnectivityMode;
  lastUpdatedLabel: string;
  showModePreview?: boolean;
}) {
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const connectivityOverride = useAppSelector(selectConnectivityOverride);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const options: { key: ConnectivityOverride; label: string }[] = [
    { key: 'auto', label: 'Auto' },
    { key: 'live', label: t('liveGps') },
    { key: 'stale', label: t('gpsStale') },
    { key: 'offline', label: t('offlineMode') },
  ];

  return (
    <View style={styles.freshnessWrap}>
      {mode === 'stale' ? (
        <View style={styles.warningBanner}>
          <Ionicons name="warning" size={20} color={colors.warning} />
          <View style={styles.flex}>
            <Text style={styles.warningBannerTitle}>{t('staleBannerTitle')}</Text>
            <Text style={styles.warningBannerBody}>
              {t('staleBannerBody')} ({t('lastKnownLabel')}: {lastUpdatedLabel})
            </Text>
          </View>
        </View>
      ) : null}

      {mode === 'offline' ? (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline" size={20} color={colors.amberDark} />
          <View style={styles.flex}>
            <Text style={styles.offlineBannerTitle}>{t('offlineBannerTitle')}</Text>
            <Text style={styles.offlineBannerBody}>{t('offlineBannerBody')}</Text>
          </View>
        </View>
      ) : null}

      {showModePreview ? (
        <View style={styles.previewRow}>
          <Text style={styles.previewLabel}>{t('statePreviewLabel')}:</Text>
          <View style={styles.previewPills}>
            {options.map((opt) => {
              const active = connectivityOverride === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => dispatch(setConnectivityOverride(opt.key))}
                  style={[styles.previewPill, active && styles.previewPillActive]}
                >
                  <Text style={[styles.previewPillText, active && styles.previewPillTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function ActiveLeaveBanner({
  leave,
  stopName,
  onManage,
}: {
  leave: TransportRequestItem;
  stopName: string;
  onManage: () => void;
}) {
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.leaveBanner}>
      <View style={styles.leaveBannerIcon}>
        <Ionicons name="calendar-outline" size={18} color={colors.info} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.leaveBannerTitle}>
          {t('onLeaveTodayTitle')} • {leave.tripsAffected}
        </Text>
        <Text style={styles.leaveBannerBody}>
          {t('onLeaveTodayDesc')} {stopName} ({leave.dateLabel}).
        </Text>
      </View>
      <TouchableOpacity onPress={onManage} style={styles.leaveBannerAction}>
        <Text style={styles.leaveBannerActionText}>{t('manageLeaveCta')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    safe: { flex: 1, backgroundColor: colors.canvas },
    canvas: { flex: 1, backgroundColor: colors.canvas },
    scrollContent: { padding: 16, paddingBottom: 32 },

    headerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 16,
    },
    headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      flex: 1,
      fontSize: 20,
      fontWeight: '800',
      color: colors.heading,
    },

    btn: {
      minHeight: 52,
      borderRadius: PARENT_RADIUS.md,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    btnInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    btnText: {
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
    },

    inputGroup: { marginBottom: 14 },
    inputLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 6,
    },
    inputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 50,
      borderRadius: PARENT_RADIUS.md,
      borderWidth: 1.5,
      backgroundColor: colors.surface,
      paddingHorizontal: 12,
      gap: 8,
    },
    prefixBadge: {
      backgroundColor: colors.mutedSurface,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
    },
    prefixText: {
      color: colors.heading,
      fontSize: 14,
      fontWeight: '700',
    },
    input: {
      flex: 1,
      color: colors.text,
      fontSize: 15,
      paddingVertical: 10,
    },
    helperText: {
      marginTop: 5,
      fontSize: 12,
      color: colors.textMuted,
    },
    errorText: {
      marginTop: 5,
      fontSize: 12,
      fontWeight: '600',
      color: colors.error,
    },

    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: PARENT_RADIUS.pill,
      borderWidth: 1,
    },
    badgeDot: { width: 7, height: 7, borderRadius: 99 },
    badgeText: { fontSize: 11, fontWeight: '700' },

    langToggle: {
      flexDirection: 'row',
      backgroundColor: colors.mutedSurface,
      borderRadius: PARENT_RADIUS.pill,
      padding: 3,
      borderWidth: 1,
      borderColor: colors.border,
    },
    langBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: PARENT_RADIUS.pill,
    },
    themeBtnRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    langBtnActive: {
      backgroundColor: colors.amber,
    },
    langText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    langTextActive: {
      color: colors.amberOn,
    },
    compactThemeBtn: {
      width: 32,
      height: 32,
      borderRadius: PARENT_RADIUS.pill,
      backgroundColor: colors.mutedSurface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },

    childBar: { marginBottom: 14, flexGrow: 0 },
    childBarContent: { gap: 10, paddingRight: 8 },
    childCard: {
      minWidth: 168,
      maxWidth: 210,
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.md,
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    childCardActive: {
      backgroundColor: colors.heroBg,
      borderColor: colors.amber,
    },
    childCardTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    childStatusDot: { width: 8, height: 8, borderRadius: 99 },
    childCardName: {
      flex: 1,
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
    },
    childCardNameActive: { color: colors.heroText },
    childCardMeta: {
      marginTop: 4,
      fontSize: 12,
      fontWeight: '600',
      color: colors.textMuted,
    },
    childCardMetaActive: { color: colors.heroSubText },

    freshnessWrap: { gap: 8, marginBottom: 14 },
    warningBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.warningBg,
      borderColor: colors.warningBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
    },
    warningBannerTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.amberDark,
    },
    warningBannerBody: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 17,
    },
    offlineBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      backgroundColor: colors.amberBg,
      borderColor: colors.amberBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
    },
    offlineBannerTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.heading,
    },
    offlineBannerBody: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 17,
    },
    previewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.sm,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
    },
    previewPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    previewPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: PARENT_RADIUS.pill,
      backgroundColor: colors.mutedSurface,
    },
    previewPillActive: { backgroundColor: colors.primaryBtnBg },
    previewPillText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
    previewPillTextActive: { color: colors.primaryBtnText },

    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.xl,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 24,
      alignItems: 'center',
      gap: 10,
      marginTop: 8,
      marginBottom: 14,
    },
    emptyIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: colors.amberBg,
      borderWidth: 1,
      borderColor: colors.amberBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.heading,
      textAlign: 'center',
    },
    emptyBody: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    emptyAction: {
      width: '100%',
      marginTop: 6,
    },

    leaveBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.infoBg,
      borderColor: colors.infoBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
      marginBottom: 14,
    },
    leaveBannerIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.infoBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    leaveBannerTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.heading,
    },
    leaveBannerBody: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 17,
    },
    leaveBannerAction: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: PARENT_RADIUS.pill,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.infoBorder,
    },
    leaveBannerActionText: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.info,
    },
  });
