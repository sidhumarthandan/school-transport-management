import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { useAuth } from '../../../store/authStore';
import { UserRole } from '../../../types/navigation.types';

const ROLE_ICONS: Record<UserRole, keyof typeof Ionicons.glyphMap> = {
  parent: 'home-outline',
  admin: 'grid-outline',
  driver: 'navigate-outline',
  attendant: 'clipboard-outline',
};

export function RoleSelectScreen() {
  const { user, selectRole, logout } = useAuth();
  const [busyRole, setBusyRole] = useState<UserRole | null>(null);

  if (!user) return null;

  const handleSelect = async (role: UserRole) => {
    try {
      setBusyRole(role);
      await selectRole(role);
    } finally {
      setBusyRole(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>Choose Workspace</Text>
        <Text style={styles.subtitle}>
          Your account has multiple authorized roles. Select which role home to open.
        </Text>

        <View style={styles.list}>
          {user.roles.map((role) => {
            const theme = ROLE_THEMES[role];
            return (
              <TouchableOpacity
                key={role}
                disabled={busyRole !== null}
                onPress={() => handleSelect(role)}
                style={[styles.roleCard, { backgroundColor: theme.softBg, borderColor: `${theme.accent}66` }]}
              >
                <View style={[styles.iconBox, { backgroundColor: `${theme.accent}22` }]}>
                  <Ionicons name={ROLE_ICONS[role]} size={24} color={theme.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.roleTitle, { color: theme.accent }]}>{theme.label}</Text>
                  <Text style={styles.roleSubtitle}>{theme.subtitle}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity onPress={logout} style={styles.logoutLink}>
          <Text style={styles.logoutText}>Sign in with a different account</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, padding: 20, justifyContent: 'center' },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.textMuted, fontSize: 14, marginTop: 6, marginBottom: 24, lineHeight: 20 },
  list: { gap: 12 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTitle: { fontSize: 16, fontWeight: '800' },
  roleSubtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  logoutLink: { marginTop: 24, alignItems: 'center' },
  logoutText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
});
