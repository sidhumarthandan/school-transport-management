import React, { useMemo } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAppSelector } from '../../../../store/hooks';
import {
  ParentButton,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import { selectEmergencyContacts } from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';

export function EmergencyContactsScreen() {
  const navigation = useNavigation();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const emergencyContacts = useAppSelector(selectEmergencyContacts);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const callPhone = (phone: string) => {
    Linking.openURL(`tel:${phone}`).catch(() => {});
  };

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('emergencyTitle')} onBack={() => navigation.goBack()} />

      {/* Green Offline Availability Banner */}
      <View style={styles.offlineReadyBanner}>
        <Ionicons name="shield-checkmark" size={20} color={colors.success} />
        <Text style={styles.offlineReadyText}>{t('emergencyOfflineBanner')}</Text>
      </View>

      <View style={styles.list}>
        {emergencyContacts.map((contact) => {
          const isCritical = contact.priority === 'critical';
          return (
            <View
              key={contact.id}
              style={[styles.card, isCritical && styles.criticalCard]}
            >
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <ParentStatusBadge
                    label={contact.badge}
                    tone={isCritical ? 'error' : contact.priority === 'primary' ? 'navy' : 'info'}
                  />
                  <Text style={styles.title}>{contact.title}</Text>
                  <Text style={styles.subtitle}>{contact.subtitle}</Text>
                  <Text style={styles.phoneText}>{contact.displayPhone}</Text>
                </View>
              </View>

              <ParentButton
                title={`${t('callNow')} • ${contact.displayPhone}`}
                icon="call"
                variant={isCritical ? 'danger' : 'primary'}
                onPress={() => callPhone(contact.phone)}
              />
            </View>
          );
        })}
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    offlineReadyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.successBg,
      borderColor: colors.successBorder,
      borderWidth: 1,
      borderRadius: PARENT_RADIUS.md,
      padding: 12,
      marginBottom: 14,
    },
    offlineReadyText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.success,
    },
    list: { gap: 12 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 12,
    },
    criticalCard: {
      borderColor: colors.errorBorder,
    },
    topRow: { flexDirection: 'row', alignItems: 'flex-start' },
    title: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.heading,
      marginTop: 8,
    },
    subtitle: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    phoneText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
      marginTop: 6,
    },
  });
