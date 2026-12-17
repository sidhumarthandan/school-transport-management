import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { DriverHomeScreen } from '../../features/driver/dashboard/DriverHomeScreen';
import { ProfileTabScreen, TabPlaceholderScreen } from '../../shared/components/UI';
import { buildRoleTabOptions } from './tabBarOptions';

const Tab = createBottomTabNavigator();

function RouteTab() {
  return (
    <TabPlaceholderScreen
      role="driver"
      icon="git-branch-outline"
      title="Route & Navigation"
      description="View ordered stops, next pickup point, and turn-by-turn navigation handoff."
    />
  );
}

function TripsTab() {
  return (
    <TabPlaceholderScreen
      role="driver"
      icon="time-outline"
      title="Assigned Trips"
      description="View morning and afternoon trip schedules, checklists, and completed history."
    />
  );
}

function ProfileTab() {
  return <ProfileTabScreen role="driver" />;
}

export function DriverNavigator() {
  return (
    <Tab.Navigator screenOptions={buildRoleTabOptions('driver')}>
      <Tab.Screen
        name="Home"
        component={DriverHomeScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Route"
        component={RouteTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="git-branch-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Trips"
        component={TripsTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="time-outline" color={color} size={size} />,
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
