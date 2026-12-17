import React, { useState } from 'react';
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
import { useParent } from '../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../theme/parentTheme';
import { ConnectivityMode, ConnectivityOverride } from '../types/parent.types';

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
                  tintColor={PARENT_COLORS.navy}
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
            <Ionicons name="arrow-back" size={20} color={PARENT_COLORS.navy} />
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
  const palette = {
    primary: { bg: PARENT_COLORS.navy, text: PARENT_COLORS.white, border: PARENT_COLORS.navy },
    accent: { bg: PARENT_COLORS.amber, text: PARENT_COLORS.navy, border: PARENT_COLORS.amber },
    outline: { bg: PARENT_COLORS.surface, text: PARENT_COLORS.navy, border: PARENT_COLORS.navy },
    ghost: { bg: 'transparent', text: PARENT_COLORS.navy, border: 'transparent' },
    danger: { bg: PARENT_COLORS.errorBg, text: PARENT_COLORS.error, border: PARENT_COLORS.errorBorder },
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
  const [focused, setFocused] = useState(false);

  const borderColor = errorText
    ? PARENT_COLORS.error
    : focused
      ? PARENT_COLORS.navy
      : PARENT_COLORS.border;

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
          placeholderTextColor={PARENT_COLORS.textMuted}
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
  const palette = {
    success: { bg: PARENT_COLORS.successBg, text: PARENT_COLORS.success, border: PARENT_COLORS.successBorder },
    warning: { bg: PARENT_COLORS.warningBg, text: PARENT_COLORS.warning, border: PARENT_COLORS.warningBorder },
    error: { bg: PARENT_COLORS.errorBg, text: PARENT_COLORS.error, border: PARENT_COLORS.errorBorder },
    info: { bg: PARENT_COLORS.infoBg, text: PARENT_COLORS.info, border: PARENT_COLORS.infoBorder },
    navy: { bg: PARENT_COLORS.navySoft, text: PARENT_COLORS.navy, border: '#CBD5E1' },
    neutral: { bg: PARENT_COLORS.mutedSurface, text: PARENT_COLORS.textSecondary, border: PARENT_COLORS.border },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {dot ? <View style={[styles.badgeDot, { backgroundColor: palette.text }]} /> : null}
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function LanguageToggle() {
  const { language, setLanguage } = useParent();
  return (
    <View style={styles.langToggle} accessibilityRole="radiogroup" accessibilityLabel="Language selector">
      <TouchableOpacity
        onPress={() => setLanguage('en')}
        style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
      >
        <Text style={[styles.langText, language === 'en' && styles.langTextActive]}>EN</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => setLanguage('ta')}
        style={[styles.langBtn, language === 'ta' && styles.langBtnActive]}
      >
        <Text style={[styles.langText, language === 'ta' && styles.langTextActive]}>தமிழ்</Text>
      </TouchableOpacity>
    </View>
  );
}

export function ChildSelectorBar() {
  const { childrenList, selectedChild, setSelectedChildId } = useParent();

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
            ? PARENT_COLORS.success
            : child.boardingStatus === 'absent'
              ? PARENT_COLORS.error
              : PARENT_COLORS.amber;

        return (
          <TouchableOpacity
            key={child.id}
            activeOpacity={0.85}
            onPress={() => setSelectedChildId(child.id)}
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
  const { t, connectivityOverride, setConnectivityOverride } = useParent();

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
          <Ionicons name="warning" size={20} color={PARENT_COLORS.warning} />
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
          <Ionicons name="cloud-offline" size={20} color={PARENT_COLORS.navy} />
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
                  onPress={() => setConnectivityOverride(opt.key)}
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: PARENT_COLORS.canvas },
  canvas: { flex: 1, backgroundColor: PARENT_COLORS.canvas },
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
    backgroundColor: PARENT_COLORS.surface,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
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
    color: PARENT_COLORS.text,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    borderRadius: PARENT_RADIUS.md,
    borderWidth: 1.5,
    backgroundColor: PARENT_COLORS.surface,
    paddingHorizontal: 12,
    gap: 8,
  },
  prefixBadge: {
    backgroundColor: PARENT_COLORS.mutedSurface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  prefixText: {
    color: PARENT_COLORS.navy,
    fontSize: 14,
    fontWeight: '700',
  },
  input: {
    flex: 1,
    color: PARENT_COLORS.text,
    fontSize: 15,
    paddingVertical: 10,
  },
  helperText: {
    marginTop: 5,
    fontSize: 12,
    color: PARENT_COLORS.textMuted,
  },
  errorText: {
    marginTop: 5,
    fontSize: 12,
    fontWeight: '600',
    color: PARENT_COLORS.error,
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
    backgroundColor: PARENT_COLORS.mutedSurface,
    borderRadius: PARENT_RADIUS.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: PARENT_RADIUS.pill,
  },
  langBtnActive: {
    backgroundColor: PARENT_COLORS.navy,
  },
  langText: {
    fontSize: 11,
    fontWeight: '700',
    color: PARENT_COLORS.textSecondary,
  },
  langTextActive: {
    color: PARENT_COLORS.white,
  },

  childBar: { marginBottom: 14, flexGrow: 0 },
  childBarContent: { gap: 10, paddingRight: 8 },
  childCard: {
    minWidth: 168,
    maxWidth: 210,
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderColor: PARENT_COLORS.border,
  },
  childCardActive: {
    backgroundColor: PARENT_COLORS.navy,
    borderColor: PARENT_COLORS.navy,
  },
  childCardTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  childStatusDot: { width: 8, height: 8, borderRadius: 99 },
  childCardName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: PARENT_COLORS.text,
  },
  childCardNameActive: { color: PARENT_COLORS.white },
  childCardMeta: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
    color: PARENT_COLORS.textMuted,
  },
  childCardMetaActive: { color: '#CBD5E1' },

  freshnessWrap: { gap: 8, marginBottom: 14 },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: PARENT_COLORS.warningBg,
    borderColor: PARENT_COLORS.warningBorder,
    borderWidth: 1,
    borderRadius: PARENT_RADIUS.md,
    padding: 12,
  },
  warningBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: PARENT_COLORS.amberDark,
  },
  warningBannerBody: {
    fontSize: 12,
    color: PARENT_COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: PARENT_COLORS.amberBg,
    borderColor: PARENT_COLORS.amber,
    borderWidth: 1,
    borderRadius: PARENT_RADIUS.md,
    padding: 12,
  },
  offlineBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
  },
  offlineBannerBody: {
    fontSize: 12,
    color: PARENT_COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: PARENT_COLORS.textMuted,
  },
  previewPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  previewPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: PARENT_RADIUS.pill,
    backgroundColor: PARENT_COLORS.mutedSurface,
  },
  previewPillActive: { backgroundColor: PARENT_COLORS.navy },
  previewPillText: { fontSize: 11, fontWeight: '700', color: PARENT_COLORS.textSecondary },
  previewPillTextActive: { color: PARENT_COLORS.white },
});
