import React from 'react';
import { ForceChangePasswordScreen } from '../../features/auth/screens/ForceChangePasswordScreen';
import { useAuth } from '../../store/authStore';
import { AdminNavigator } from './AdminNavigator';
import { AttendantNavigator } from './AttendantNavigator';
import { DriverNavigator } from './DriverNavigator';
import { ParentNavigator } from './ParentNavigator';

export function RoleResolver() {
  const { user } = useAuth();

  if (!user) return null;
  if (user.mustChangePassword) return <ForceChangePasswordScreen />;

  switch (user.role) {
    case 'admin':
      return <AdminNavigator />;
    case 'driver':
      return <DriverNavigator />;
    case 'attendant':
      return <AttendantNavigator />;
    case 'parent':
      return <ParentNavigator />;
    default:
      return null;
  }
}
