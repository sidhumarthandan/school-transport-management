import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppSelector } from '../../../../store/hooks';
import {
  ChildSelectorBar,
  ParentEmptyState,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import { selectSelectedChild } from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';

export function ChildTransportDetailsScreen() {
  const navigation = useNavigation();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const styles = useMemo(() => createStyles(colors), [colors]);

  if (!selectedChild) {
    return (
      <ParentScreenContainer>
        <ParentHeaderBar title={t('childDetailsTitle')} onBack={() => navigation.goBack()} />
        <ParentEmptyState
          icon="school-outline"
          title={t('noChildrenTitle')}
          body={t('noChildrenBody')}
        />
      </ParentScreenContainer>
    );
  }

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('childDetailsTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

      {/* Hero Header Card */}
      <View style={styles.navyHeader}>
        <View style={styles.badgeRow}>
          <ParentStatusBadge label={selectedChild.gradeSection} tone="warning" />
          <ParentStatusBadge label={selectedChild.guardianScope} tone="info" />
        </View>
        <Text style={styles.studentName}>{selectedChild.fullName}</Text>
        <Text style={styles.schoolName}>{selectedChild.schoolName}</Text>
      </View>

      {/* Card 1: Student & Guardian Scope */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('studentGuardianCard')}</Text>
        <DetailRow label="Student" value={selectedChild.fullName} styles={styles} />
        <DetailRow label="Class / Section" value={selectedChild.gradeSection} styles={styles} />
        <DetailRow label="Guardian Role" value={selectedChild.guardianScope} styles={styles} />
        <DetailRow label="Alert Permissions" value="Boarding, Proximity, Delay & SOS" styles={styles} />
      </View>

      {/* Card 2: Assigned Route & Bus */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('routeBusCard')}</Text>
        <DetailRow
          label="Route"
          value={`${selectedChild.routeCode} • ${selectedChild.routeName}`}
          styles={styles}
        />
        <DetailRow label="Bus Number" value={selectedChild.busCode} styles={styles} />
        <DetailRow label="Registration" value={selectedChild.registrationNumber} styles={styles} />
        <DetailRow
          label={t('driverLabel')}
          value={`${selectedChild.driverName} (${selectedChild.driverPhoneMasked})`}
          styles={styles}
        />
        <DetailRow
          label={t('attendantLabel')}
          value={`${selectedChild.attendantName} (${selectedChild.attendantPhoneMasked})`}
          styles={styles}
        />
      </View>

      {/* Card 3: Assigned Stop & Schedule */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('stopScheduleCard')}</Text>
        <DetailRow label={t('assignedStop')} value={selectedChild.pickupStopName} styles={styles} />
        <DetailRow label={t('landmarkLabel')} value={selectedChild.pickupLandmark} styles={styles} />
        <DetailRow label={t('morningPickup')} value={selectedChild.morningPickupTime} styles={styles} />
        <DetailRow label={t('afternoonDropoff')} value={selectedChild.afternoonDropTime} styles={styles} />
      </View>
    </ParentScreenContainer>
  );
}

function DetailRow({
  label,
  value,
  styles,
}: {
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    navyHeader: {
      backgroundColor: colors.heroBg,
      borderWidth: 1,
      borderColor: colors.heroBorder,
      borderRadius: PARENT_RADIUS.xl,
      padding: 16,
      marginBottom: 14,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 10,
    },
    studentName: {
      color: colors.heroText,
      fontSize: 21,
      fontWeight: '800',
    },
    schoolName: {
      color: colors.heroSubText,
      fontSize: 13,
      marginTop: 3,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 14,
      gap: 10,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.heading,
      marginBottom: 2,
    },
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 12,
      paddingVertical: 3,
    },
    detailLabel: {
      fontSize: 13,
      color: colors.textMuted,
    },
    detailValue: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'right',
    },
  });
