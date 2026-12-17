import React from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../../../store/authStore';
import {
  LanguageToggle,
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../../theme/parentTheme';
import { NotificationPreferences, ParentStackParamList } from '../../types/parent.types';

type Nav = NativeStackNavigationProp<ParentStackParamList>;

export function ParentProfileScreen() {
  const navigation = useNavigation<Nav>();
  const { user, logout, requestRoleSwitch } = useAuth();
  const {
    t,
    childrenList,
    setSelectedChildId,
    notificationPrefs,
    toggleNotificationPref,
  } = useParent();

  const prefRows: { key: keyof NotificationPreferences; label: string }[] = [
    { key: 'approachingStop', label: t('prefApproaching') },
    { key: 'boardingDropoff', label: t('prefBoarding') },
    { key: 'delaysEmergencies', label: t('prefDelays') },
    { key: 'offlineMorningReminder', label: t('prefOfflineMorning') },
  ];

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('profileTitle')} showLanguageToggle={false} />

      {/* Guardian Profile Card */}
      <View style={styles.guardianCard}>
        <View style={styles.guardianTop}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.fullName || 'P').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.guardianName}>{user?.fullName}</Text>
            <Text style={styles.guardianSchool}>
              {user?.schoolName} • {user?.campusName}
            </Text>
          </View>
          <ParentStatusBadge label="Primary Guardian" tone="warning" />
        </View>

        <View style={styles.contactRow}>
          <Text style={styles.contactLabel}>{user?.phone}</Text>
          <Text style={styles.contactLabel}>{user?.email}</Text>
        </View>
      </View>

      {/* Linked Children */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('linkedChildren')}</Text>
        {childrenList.map((child) => (
          <TouchableOpacity
            key={child.id}
            activeOpacity={0.8}
            onPress={() => {
              setSelectedChildId(child.id);
              navigation.navigate('ChildTransportDetails', { childId: child.id });
            }}
            style={styles.navRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.navTitle}>{child.fullName}</Text>
              <Text style={styles.navSub}>
                {child.gradeSection} • {child.busCode} ({child.pickupStopName})
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={PARENT_COLORS.textMuted} />
          </TouchableOpacity>
        ))}
      </View>

      {/* Language Toggle */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>{t('languageLabel')}</Text>
          <LanguageToggle />
        </View>
      </View>

      {/* 4 Notification Preferences */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('notificationPrefs')}</Text>
        {prefRows.map((pref) => (
          <View key={pref.key} style={styles.switchRow}>
            <Text style={styles.switchLabel}>{pref.label}</Text>
            <Switch
              value={notificationPrefs[pref.key]}
              onValueChange={() => toggleNotificationPref(pref.key)}
              trackColor={{ false: '#CBD5E1', true: PARENT_COLORS.navy }}
              thumbColor={notificationPrefs[pref.key] ? PARENT_COLORS.amber : '#FFFFFF'}
            />
          </View>
        ))}
      </View>

      {/* Shortcuts */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('shortcutsTitle')}</Text>
        <TouchableOpacity
          style={styles.navRow}
          onPress={() => navigation.navigate('Requests')}
        >
          <Ionicons name="calendar-outline" size={18} color={PARENT_COLORS.navy} />
          <Text style={styles.shortcutText}>{t('actionRequests')}</Text>
          <Ionicons name="chevron-forward" size={18} color={PARENT_COLORS.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navRow}
          onPress={() => navigation.navigate('EmergencyContacts')}
        >
          <Ionicons name="call-outline" size={18} color={PARENT_COLORS.error} />
          <Text style={styles.shortcutText}>{t('actionEmergency')}</Text>
          <Ionicons name="chevron-forward" size={18} color={PARENT_COLORS.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Session Actions */}
      <View style={styles.sessionActions}>
        {user && user.roles.length > 1 ? (
          <ParentButton
            title={t('switchRole')}
            variant="outline"
            onPress={requestRoleSwitch}
          />
        ) : null}
        <ParentButton title={t('signOut')} variant="danger" icon="log-out-outline" onPress={logout} />
      </View>
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  guardianCard: {
    backgroundColor: PARENT_COLORS.navy,
    borderRadius: PARENT_RADIUS.xl,
    padding: 16,
    marginBottom: 14,
  },
  guardianTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 99,
    backgroundColor: PARENT_COLORS.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: PARENT_COLORS.navy },
  guardianName: { color: PARENT_COLORS.white, fontSize: 17, fontWeight: '800' },
  guardianSchool: { color: '#CBD5E1', fontSize: 12, marginTop: 2 },
  contactRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: PARENT_COLORS.navyLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  contactLabel: { color: '#E2E8F0', fontSize: 12, fontWeight: '600' },

  card: {
    backgroundColor: PARENT_COLORS.surface,
    borderRadius: PARENT_RADIUS.lg,
    borderWidth: 1,
    borderColor: PARENT_COLORS.border,
    padding: 14,
    marginBottom: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: PARENT_COLORS.navy,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: PARENT_COLORS.mutedSurface,
  },
  navTitle: { fontSize: 14, fontWeight: '700', color: PARENT_COLORS.text },
  navSub: { fontSize: 12, color: PARENT_COLORS.textMuted, marginTop: 2 },
  shortcutText: { flex: 1, fontSize: 14, fontWeight: '700', color: PARENT_COLORS.text },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 4,
  },
  switchLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: PARENT_COLORS.text },
  sessionActions: { gap: 10 },
});
