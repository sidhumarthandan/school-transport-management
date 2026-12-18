import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AttendanceHistoryScreen } from '../../features/parent/attendance/screens/AttendanceHistoryScreen';
import { ChildTransportDetailsScreen } from '../../features/parent/children/screens/ChildTransportDetailsScreen';
import { ParentHomeScreen } from '../../features/parent/dashboard/ParentHomeScreen';
import { EmergencyContactsScreen } from '../../features/parent/emergency/screens/EmergencyContactsScreen';
import { AlertsScreen } from '../../features/parent/notifications/screens/AlertsScreen';
import { NotificationDetailsScreen } from '../../features/parent/notifications/screens/NotificationDetailsScreen';
import { ParentProfileScreen } from '../../features/parent/profile/screens/ParentProfileScreen';
import { LeaveRequestScreen } from '../../features/parent/requests/screens/LeaveRequestScreen';
import { PickupDropChangeScreen } from '../../features/parent/requests/screens/PickupDropChangeScreen';
import { RequestsScreen } from '../../features/parent/requests/screens/RequestsScreen';
import { ParentProvider, useParent } from '../../features/parent/store/ParentContext';
import { LiveTrackingScreen } from '../../features/parent/tracking/screens/LiveTrackingScreen';
import { TripDetailsScreen } from '../../features/parent/trips/screens/TripDetailsScreen';
import { ParentStackParamList } from '../../features/parent/types/parent.types';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<ParentStackParamList>();

function ParentTabs() {
  const { t, unreadAlertsCount, colors, themeMode } = useParent();

  return (
    <>
      <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.tabActive,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: 64,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
          },
        }}
      >
        <Tab.Screen
          name="Home"
          component={ParentHomeScreen}
          options={{
            tabBarLabel: t('tabHome'),
            tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} />,
          }}
        />
        <Tab.Screen
          name="TrackBus"
          component={LiveTrackingScreen}
          options={{
            tabBarLabel: t('tabTrackBus'),
            tabBarIcon: ({ color, size }) => <Ionicons name="bus-outline" color={color} size={size} />,
          }}
        />
        <Tab.Screen
          name="Alerts"
          component={AlertsScreen}
          options={{
            tabBarLabel: t('tabAlerts'),
            tabBarBadge: unreadAlertsCount > 0 ? unreadAlertsCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: colors.amber,
              color: colors.amberOn,
              fontSize: 10,
              fontWeight: '800',
            },
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="notifications-outline" color={color} size={size} />
            ),
          }}
        />
        <Tab.Screen
          name="Profile"
          component={ParentProfileScreen}
          options={{
            tabBarLabel: t('tabProfile'),
            tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color} size={size} />,
          }}
        />
      </Tab.Navigator>
    </>
  );
}

export function ParentNavigator() {
  return (
    <ParentProvider>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="ParentTabs" component={ParentTabs} />
        <Stack.Screen name="ChildTransportDetails" component={ChildTransportDetailsScreen} />
        <Stack.Screen name="TripDetails" component={TripDetailsScreen} />
        <Stack.Screen name="AttendanceHistory" component={AttendanceHistoryScreen} />
        <Stack.Screen name="NotificationDetails" component={NotificationDetailsScreen} />
        <Stack.Screen name="Requests" component={RequestsScreen} />
        <Stack.Screen name="LeaveRequest" component={LeaveRequestScreen} />
        <Stack.Screen name="PickupDropChange" component={PickupDropChangeScreen} />
        <Stack.Screen name="EmergencyContacts" component={EmergencyContactsScreen} />
      </Stack.Navigator>
    </ParentProvider>
  );
}
