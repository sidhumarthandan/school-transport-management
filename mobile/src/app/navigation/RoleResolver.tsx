import React from 'react';
import { ForceChangePasswordScreen } from '../../features/auth/screens/ForceChangePasswordScreen';
import { RoleSelectScreen } from '../../features/auth/screens/RoleSelectScreen';
import { useAuth } from '../../store/authStore';
import { AdminNavigator } from './AdminNavigator';
import { AttendantNavigator } from './AttendantNavigator';
import { DriverNavigator } from './DriverNavigator';
import { ParentNavigator } from './ParentNavigator';

export function RoleResolver() {
  const { user, needsRoleSelection } = useAuth();

  if (!user) return null;
  if (user.mustChangePassword) return <ForceChangePasswordScreen />;
  if (needsRoleSelection) return <RoleSelectScreen />;

  switch (user.activeRole) {
    case 'admin':
      return <AdminNavigator />;
    case 'driver':
      return <DriverNavigator />;
    case 'attendant':
      return <AttendantNavigator />;
    case 'parent':
      return <ParentNavigator />;
    default:
      return <RoleSelectScreen />;
  }
}
