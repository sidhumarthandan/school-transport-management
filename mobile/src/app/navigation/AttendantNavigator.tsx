import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { AttendantHomeScreen } from '../../features/attendant/dashboard/AttendantHomeScreen';
import { ProfileTabScreen, TabPlaceholderScreen } from '../../shared/components/UI';
import { buildRoleTabOptions } from './tabBarOptions';

const Tab = createBottomTabNavigator();

function StudentsTab() {
  return (
    <TabPlaceholderScreen
      role="attendant"
      icon="people-outline"
      title="Stop-wise Students"
      description="Search expected students by stop and view authorized guardian contact details."
    />
  );
}

function AttendanceTab() {
  return (
    <TabPlaceholderScreen
      role="attendant"
      icon="checkbox-outline"
      title="Boarding & Attendance"
      description="Mark student boarding/deboarding with offline queue and trip completion reconciliation."
    />
  );
}

function ProfileTab() {
  return <ProfileTabScreen role="attendant" />;
}

export function AttendantNavigator() {
  return (
    <Tab.Navigator screenOptions={buildRoleTabOptions('attendant')}>
      <Tab.Screen
        name="Home"
        component={AttendantHomeScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Students"
        component={StudentsTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Attendance"
        component={AttendanceTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="checkbox-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}
