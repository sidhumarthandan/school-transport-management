import React, { useState } from 'react';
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
import { Ionicons } from '@expo/vector-icons';
import { COLORS, ROLE_THEMES } from '../../../core/theme/colors';
import { AppButton, AppInput, StatusBadge } from '../../../shared/components/UI';
import { useAuth } from '../../../store/authStore';

export function ForceChangePasswordScreen() {
  const { user, verificationInfo, resendFirstChangeCode, completeFirstPasswordChange, logout } =
    useAuth();
  const [code, setCode] = useState(verificationInfo?.devVerificationCode || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string>(
    verificationInfo?.emailSent
      ? `A 6-digit verification code was sent to ${user?.email}.`
      : verificationInfo?.devVerificationCode
      ? `Gmail SMTP not configured yet — Dev Code: ${verificationInfo.devVerificationCode}`
      : `Tap "Send Code to Email" to verify ${user?.email} and change your password.`
  );

  if (!user) return null;

  const theme = ROLE_THEMES[user.activeRole];

  const handleResend = async () => {
    setError(null);
    try {
      setResending(true);
      const info = await resendFirstChangeCode();
      setInfoMessage(
        info.emailSent
          ? `A fresh 6-digit verification code was sent to ${info.codeSentTo}.`
          : info.devVerificationCode
          ? `Gmail SMTP not configured yet — Dev Code: ${info.devVerificationCode}`
          : `Code generated for ${info.codeSentTo}.`
      );
      if (info.devVerificationCode) {
        setCode(info.devVerificationCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);

    if (code.trim().length !== 6) {
      setError('Enter the 6-digit verification code sent to your email.');
      return;
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      await completeFirstPasswordChange(code.trim(), newPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.headerBlock}>
            <View
              style={[
                styles.iconBox,
                { backgroundColor: COLORS.warningBg, borderColor: `${COLORS.warning}66` },
              ]}
            >
              <Ionicons name="shield-half-outline" size={28} color={COLORS.warning} />
            </View>
            <StatusBadge label="First-Time Verification" tone="warning" />
            <Text style={styles.title}>Verify Code & Change Password</Text>
            <Text style={styles.subtitle}>
              First-time login requires verifying your email ({user.email}) before accessing your{' '}
              <Text style={{ color: theme.accent, fontWeight: '700', textTransform: 'capitalize' }}>
                {user.activeRole}
              </Text>{' '}
              workspace.
            </Text>
          </View>

          <View style={styles.infoBanner}>
            <Ionicons name="mail-outline" size={18} color={COLORS.info} />
            <Text style={styles.infoText}>{infoMessage}</Text>
          </View>

          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <AppInput
              label="6-Digit Email Verification Code"
              icon="key-outline"
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
            />

            <AppInput
              label="New Password"
              icon="lock-closed-outline"
              placeholder="At least 6 characters"
              secureTextEntry={!showPassword}
              value={newPassword}
              onChangeText={setNewPassword}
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

            <AppInput
              label="Confirm New Password"
              icon="shield-checkmark-outline"
              placeholder="Re-enter new password"
              secureTextEntry={!showPassword}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <AppButton
              title="Verify Code & Save Password"
              onPress={handleSubmit}
              loading={loading}
              color={theme.accent}
            />

            <TouchableOpacity onPress={handleResend} disabled={resending} style={styles.resendWrap}>
              <Text style={[styles.resendText, { color: COLORS.info }]}>
                {resending ? 'Sending code...' : 'Send / Resend Verification Code to Email'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={logout} style={styles.logoutWrap}>
            <Text style={styles.logoutText}>Sign out and use another account</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  headerBlock: { alignItems: 'center', marginBottom: 18, gap: 8 },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: COLORS.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: `${COLORS.info}55`,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  infoText: { color: '#BFDBFE', fontSize: 13, flex: 1, lineHeight: 18 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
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
    marginBottom: 12,
  },
  errorText: { color: '#FCA5A5', fontSize: 13, flex: 1 },
  resendWrap: { marginTop: 14, alignItems: 'center' },
  resendText: { fontSize: 13, fontWeight: '700' },
  logoutWrap: { marginTop: 20, alignItems: 'center' },
  logoutText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
});
