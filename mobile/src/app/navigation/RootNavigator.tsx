import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { COLORS } from '../../core/theme/colors';
import { useAuth } from '../../store/authStore';
import { AuthNavigator } from './AuthNavigator';
import { RoleResolver } from './RoleResolver';

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.bg,
    card: COLORS.surface,
    text: COLORS.text,
    border: COLORS.border,
  },
};

export function RootNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.info} />
        <Text style={styles.splashText}>Checking session...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      {user ? <RoleResolver /> : <AuthNavigator />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  splashText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
});
