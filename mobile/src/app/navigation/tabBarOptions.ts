import { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { COLORS, ROLE_THEMES } from '../../core/theme/colors';
import { UserRole } from '../../types/navigation.types';

export function buildRoleTabOptions(role: UserRole): BottomTabNavigationOptions {
  const theme = ROLE_THEMES[role];
  return {
    headerShown: false,
    tabBarActiveTintColor: theme.accent,
    tabBarInactiveTintColor: COLORS.textMuted,
    tabBarStyle: {
      backgroundColor: COLORS.surface,
      borderTopColor: COLORS.border,
      height: 62,
      paddingBottom: 8,
      paddingTop: 6,
    },
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: '700',
    },
  };
}
