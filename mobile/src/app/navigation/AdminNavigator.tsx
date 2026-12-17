import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { AdminHomeScreen } from '../../features/admin/dashboard/AdminHomeScreen';
import { ProfileTabScreen, TabPlaceholderScreen } from '../../shared/components/UI';
import { buildRoleTabOptions } from './tabBarOptions';

const Tab = createBottomTabNavigator();

function FleetTab() {
  return (
    <TabPlaceholderScreen
      role="admin"
      icon="map-outline"
      title="Fleet & Live Map"
      description="Monitor active buses, GPS connectivity, vehicle documents, and campus routes."
    />
  );
}

function RequestsTab() {
  return (
    <TabPlaceholderScreen
      role="admin"
      icon="document-text-outline"
      title="Requests & Incidents"
      description="Review parent leave/pickup change requests and resolve operational SOS alerts."
    />
  );
}

function MoreTab() {
  return <ProfileTabScreen role="admin" />;
}

export function AdminNavigator() {
  return (
    <Tab.Navigator screenOptions={buildRoleTabOptions('admin')}>
      <Tab.Screen
        name="Home"
        component={AdminHomeScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="grid-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Fleet"
        component={FleetTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="map-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Requests"
        component={RequestsTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="clipboard-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreTab}
        options={{
          tabBarIcon: ({ color, size }) => <Ionicons name="reorder-two-outline" color={color} size={size} />,
        }}
      />
    </Tab.Navigator>
  );
}
