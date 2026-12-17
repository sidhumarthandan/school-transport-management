import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ROLE_THEMES } from '../../core/theme/colors';
import { useAuth } from '../../store/authStore';
import { UserRole } from '../../types/navigation.types';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  color?: string;
  variant?: 'primary' | 'outline';
}

export function AppButton({
  title,
  onPress,
  loading = false,
  color = COLORS.info,
  variant = 'primary',
}: AppButtonProps) {
  const isOutline = variant === 'outline';
  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      disabled={loading}
      style={[
        styles.button,
        isOutline
          ? { backgroundColor: 'transparent', borderWidth: 1, borderColor: color }
          : { backgroundColor: color },
        loading && { opacity: 0.7 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={[styles.buttonText, isOutline && { color }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

interface AppInputProps extends TextInputProps {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  rightElement?: React.ReactNode;
}

export function AppInput({ label, icon, rightElement, style, ...props }: AppInputProps) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <View style={styles.inputWrapper}>
        {icon ? <Ionicons name={icon} size={18} color={COLORS.textMuted} style={styles.inputIcon} /> : null}
        <TextInput
          placeholderTextColor="#64748B"
          style={[styles.input, style]}
          {...props}
        />
        {rightElement}
      </View>
    </View>
  );
}

export function StatusBadge({
  label,
  tone = 'info',
}: {
  label: string;
  tone?: 'info' | 'success' | 'warning' | 'danger';
}) {
  const palette = {
    info: { bg: COLORS.infoBg, text: COLORS.info },
    success: { bg: COLORS.successBg, text: COLORS.success },
    warning: { bg: COLORS.warningBg, text: COLORS.warning },
    danger: { bg: COLORS.dangerBg, text: COLORS.danger },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent: string;
}) {
  return (
    <View style={[styles.statCard, { borderTopColor: accent }]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function RoleHeader({ role }: { role: UserRole }) {
  const { user, logout } = useAuth();
  const theme = ROLE_THEMES[role];

  return (
    <View style={[styles.roleHeader, { backgroundColor: theme.softBg, borderColor: `${theme.accent}44` }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.roleKicker, { color: theme.accent }]}>{theme.label.toUpperCase()}</Text>
        <Text style={styles.roleGreeting}>Hello, {user?.fullName}</Text>
        <Text style={styles.roleSub}>
          {user?.schoolName} • {user?.campusName}
        </Text>
      </View>
      <TouchableOpacity onPress={logout} style={styles.logoutChip}>
        <Ionicons name="log-out-outline" size={18} color={COLORS.text} />
        <Text style={styles.logoutText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );
}

export function TabPlaceholderScreen({
  title,
  description,
  role,
  icon,
}: {
  title: string;
  description: string;
  role: UserRole;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  const theme = ROLE_THEMES[role];
  return (
    <SafeAreaView style={styles.screenContainer} edges={['top']}>
      <View style={styles.placeholderWrap}>
        <View style={[styles.placeholderIconBox, { backgroundColor: theme.softBg, borderColor: theme.accent }]}>
          <Ionicons name={icon} size={34} color={theme.accent} />
        </View>
        <Text style={styles.placeholderTitle}>{title}</Text>
        <Text style={styles.placeholderDesc}>{description}</Text>
      </View>
    </SafeAreaView>
  );
}

export function ProfileTabScreen({ role }: { role: UserRole }) {
  const { user, logout, requestRoleSwitch } = useAuth();
  const theme = ROLE_THEMES[role];

  return (
    <SafeAreaView style={styles.screenContainer} edges={['top']}>
      <View style={styles.profileBody}>
        <RoleHeader role={role} />
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account Details</Text>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>Email</Text>
            <Text style={styles.valueText}>{user?.email}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>Phone</Text>
            <Text style={styles.valueText}>{user?.phone}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>Active Role</Text>
            <Text style={[styles.valueText, { color: theme.accent, textTransform: 'capitalize' }]}>
              {role}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.mutedLabel}>Campus</Text>
            <Text style={styles.valueText}>{user?.campusName}</Text>
          </View>
        </View>

        {user && user.roles.length > 1 ? (
          <AppButton title="Switch Role Workspace" onPress={requestRoleSwitch} color={theme.accent} variant="outline" />
        ) : null}

        <View style={{ marginTop: 12 }}>
          <AppButton title="Sign Out" onPress={logout} color={COLORS.danger} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  button: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    color: COLORS.text,
    fontSize: 15,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderTopWidth: 3,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: '800',
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  roleHeader: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  roleKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  roleGreeting: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  roleSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 3,
  },
  logoutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logoutText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  placeholderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  placeholderIconBox: {
    width: 72,
    height: 72,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  placeholderTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  placeholderDesc: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  profileBody: {
    flex: 1,
    padding: 16,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
    gap: 12,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mutedLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  valueText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '600',
  },
});
