import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { AppButton, AppInput } from '../../../shared/components/UI';
import { useAuth } from '../../../store/authStore';
import { AuthStackParamList, UserRole } from '../../../types/navigation.types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

const DEMO_ACCOUNTS: { role: UserRole; label: string; email: string }[] = [
  { role: 'admin', label: 'Admin', email: 'admin@schoolbus.edu' },
  { role: 'driver', label: 'Driver', email: 'driver@schoolbus.edu' },
  { role: 'attendant', label: 'Attendant', email: 'attendant@schoolbus.edu' },
  { role: 'parent', label: 'Parent', email: 'parent@schoolbus.edu' },
];

export function LoginScreen({ navigation, route }: Props) {
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState(route.params?.prefillIdentifier || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(route.params?.bannerMessage || null);

  useEffect(() => {
    if (route.params?.prefillIdentifier) {
      setIdentifier(route.params.prefillIdentifier);
    }
    if (route.params?.bannerMessage) {
      setBanner(route.params.bannerMessage);
    }
  }, [route.params]);

  const handleLogin = async () => {
    setError(null);
    setBanner(null);

    if (!identifier.trim() || !password) {
      setError('Please enter both your email/phone and password.');
      return;
    }

    try {
      setLoading(true);
      await login(identifier.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const applyDemoUser = (email: string) => {
    setIdentifier(email);
    setPassword('Password@123');
    setError(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBlock}>
            <View style={styles.logoBadge}>
              <Ionicons name="bus" size={28} color={COLORS.info} />
            </View>
            <Text style={styles.title}>School Transport</Text>
            <Text style={styles.subtitle}>
              Sign in once — your authorized role workspace loads automatically.
            </Text>
          </View>

          {banner ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />
              <Text style={styles.successText}>{banner}</Text>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <AppInput
              label="Email or Phone"
              icon="person-outline"
              placeholder="e.g. parent@schoolbus.edu"
              autoCapitalize="none"
              keyboardType="email-address"
              value={identifier}
              onChangeText={setIdentifier}
            />

            <AppInput
              label="Password"
              icon="lock-closed-outline"
              placeholder="Enter your password"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              rightElement={
                <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={COLORS.textMuted}
                  />
                </TouchableOpacity>
              }
            />

            <TouchableOpacity
              style={styles.forgotLinkWrap}
              onPress={() => navigation.navigate('ForgotPassword', { initialIdentifier: identifier })}
            >
              <Text style={styles.forgotLink}>Forgot password?</Text>
            </TouchableOpacity>

            <AppButton title="Sign In" onPress={handleLogin} loading={loading} color={COLORS.info} />
          </View>

          <View style={styles.demoCard}>
            <Text style={styles.demoTitle}>Quick Fill Demo Accounts (Password@123)</Text>
            <View style={styles.demoGrid}>
              {DEMO_ACCOUNTS.map((item) => {
                const roleTheme = ROLE_THEMES[item.role];
                return (
                  <TouchableOpacity
                    key={item.role}
                    style={[styles.demoPill, { borderColor: `${roleTheme.accent}66`, backgroundColor: roleTheme.softBg }]}
                    onPress={() => applyDemoUser(item.email)}
                  >
                    <Text style={[styles.demoPillRole, { color: roleTheme.accent }]}>{item.label}</Text>
                    <Text style={styles.demoPillEmail} numberOfLines={1}>
                      {item.email}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: `${COLORS.info}55`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  forgotLinkWrap: {
    alignSelf: 'flex-end',
    marginBottom: 16,
  },
  forgotLink: {
    color: COLORS.info,
    fontSize: 13,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: `${COLORS.danger}55`,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 13,
    flex: 1,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  successText: {
    color: '#6EE7B7',
    fontSize: 13,
    flex: 1,
  },
  demoCard: {
    marginTop: 20,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  demoTitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },
  demoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  demoPill: {
    width: '48.5%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  demoPillRole: {
    fontSize: 12,
    fontWeight: '800',
  },
  demoPillEmail: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
});
