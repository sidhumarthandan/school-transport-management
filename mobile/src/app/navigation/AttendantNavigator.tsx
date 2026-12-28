import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../core/theme/colors';
import { AbsentListScreen } from '../../features/attendant/attendance/AbsentListScreen';
import { AttendanceSummaryScreen } from '../../features/attendant/attendance/AttendanceSummaryScreen';
import { BoardingScreen } from '../../features/attendant/attendance/BoardingScreen';
import { DeboardingScreen } from '../../features/attendant/attendance/DeboardingScreen';
import { AttendantHomeScreen } from '../../features/attendant/dashboard/AttendantHomeScreen';
import { SosScreen } from '../../features/attendant/emergency/SosScreen';
import { AttendantRequestsScreen } from '../../features/attendant/requests/AttendantRequestsScreen';
import { AttendantProvider, useAttendant } from '../../features/attendant/store/AttendantContext';
import { StudentDetailsScreen } from '../../features/attendant/students/StudentDetailsScreen';
import { StudentListScreen } from '../../features/attendant/students/StudentListScreen';
import { AttendantStackParamList } from '../../features/attendant/types/attendant.types';
import { ProfileTabScreen } from '../../shared/components/UI';
import { buildRoleTabOptions } from './tabBarOptions';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<AttendantStackParamList>();

function ProfileTab() {
  return <ProfileTabScreen role="attendant" />;
}

function AttendantTabs() {
  const { incidents } = useAttendant();
  const openSos = incidents.filter((i) => i.status === 'open').length;

  return (
    <Tab.Navigator screenOptions={buildRoleTabOptions('attendant')}>
      <Tab.Screen
        name="Home"
        component={AttendantHomeScreen}
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color} size={size} />,
        }}
      />
      <Tab.Screen
        name="Students"
        component={StudentListScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Attendance"
        component={AttendanceSummaryScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="checkbox-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="SOS"
        component={SosScreen}
        options={{
          tabBarActiveTintColor: COLORS.danger,
          tabBarBadge: openSos > 0 ? openSos : undefined,
          tabBarBadgeStyle: { backgroundColor: COLORS.danger, color: '#FFFFFF', fontSize: 10 },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="warning-outline" color={color} size={size} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileTab}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={color} size={size} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export function AttendantNavigator() {
  return (
    <AttendantProvider>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="AttendantTabs" component={AttendantTabs} />
        <Stack.Screen name="StudentList" component={StudentListScreen} />
        <Stack.Screen name="StudentDetails" component={StudentDetailsScreen} />
        <Stack.Screen name="Boarding" component={BoardingScreen} />
        <Stack.Screen name="Deboarding" component={DeboardingScreen} />
        <Stack.Screen name="AttendanceSummary" component={AttendanceSummaryScreen} />
        <Stack.Screen name="AbsentList" component={AbsentListScreen} />
        <Stack.Screen name="Requests" component={AttendantRequestsScreen} />
        <Stack.Screen name="SosEmergency" component={SosScreen} />
      </Stack.Navigator>
    </AttendantProvider>
  );
}
