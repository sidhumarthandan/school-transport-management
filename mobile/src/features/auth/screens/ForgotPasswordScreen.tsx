import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../../../core/api/apiClient';
import { COLORS } from '../../../core/theme/colors';
import { AppButton, AppInput } from '../../../shared/components/UI';
import { AuthStackParamList } from '../../../types/navigation.types';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation, route }: Props) {
  const [identifier, setIdentifier] = useState(route.params?.initialIdentifier || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleRequestCode = async () => {
    setError(null);
    setInfoMessage(null);

    if (!identifier.trim()) {
      setError('Enter your registered email address or phone number.');
      return;
    }

    try {
      setLoading(true);
      const res = await apiRequest<{ message: string; emailSent?: boolean; devResetCode?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ identifier: identifier.trim() }),
        }
      );
      if (res.devResetCode) {
        console.log(`[PASSWORD RESET CODE] for ${identifier.trim()}: ${res.devResetCode}`);
      }
      setInfoMessage(
        res.emailSent
          ? res.message
          : 'Reset code generated and logged to the console (notifications not configured yet).'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={COLORS.text} />
            <Text style={styles.backText}>Back to Login</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Forgot Password</Text>
          <Text style={styles.subtitle}>
            Enter your school account email or phone number to receive a 6-digit reset code.
          </Text>

          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {infoMessage ? (
            <View style={styles.infoBanner}>
              <Text style={styles.infoText}>{infoMessage}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <AppInput
              label="Registered Email or Phone"
              icon="mail-outline"
              placeholder="e.g. user@gmail.com"
              autoCapitalize="none"
              value={identifier}
              onChangeText={setIdentifier}
            />

            <AppButton
              title="Send Reset Code"
              onPress={handleRequestCode}
              loading={loading}
              color={COLORS.info}
            />

            <View style={{ marginTop: 12 }}>
              <AppButton
                title="I Have a Reset Code → Reset Password"
                variant="outline"
                color={COLORS.info}
                onPress={() =>
                  navigation.navigate('ResetPassword', {
                    identifier: identifier.trim(),
                  })
                }
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 24 },
  backText: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: COLORS.textMuted, fontSize: 14, marginTop: 6, marginBottom: 20, lineHeight: 20 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerBg,
    borderColor: `${COLORS.danger}55`,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  errorText: { color: '#FCA5A5', fontSize: 13 },
  infoBanner: {
    backgroundColor: COLORS.infoBg,
    borderColor: `${COLORS.info}55`,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  infoText: { color: '#BFDBFE', fontSize: 13, lineHeight: 19 },
  codePreview: { color: '#93C5FD', fontSize: 15, fontWeight: '800', marginTop: 6 },
});
