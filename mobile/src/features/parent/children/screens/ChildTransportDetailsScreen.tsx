import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ChildSelectorBar,
  ParentHeaderBar,
  ParentScreenContainer,
  ParentStatusBadge,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_COLORS, PARENT_RADIUS } from '../../theme/parentTheme';

export function ChildTransportDetailsScreen() {
  const navigation = useNavigation();
  const { t, selectedChild } = useParent();

  if (!selectedChild) {
    return (
      <ParentScreenContainer>
        <ParentHeaderBar title={t('childDetailsTitle')} onBack={() => navigation.goBack()} />
      </ParentScreenContainer>
    );
  }

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('childDetailsTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

      {/* Navy Header Card */}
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
        <DetailRow label="Student" value={selectedChild.fullName} />
        <DetailRow label="Class / Section" value={selectedChild.gradeSection} />
        <DetailRow label="Guardian Role" value={selectedChild.guardianScope} />
        <DetailRow label="Alert Permissions" value="Boarding, Proximity, Delay & SOS" />
      </View>

      {/* Card 2: Assigned Route & Bus */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('routeBusCard')}</Text>
        <DetailRow label="Route" value={`${selectedChild.routeCode} • ${selectedChild.routeName}`} />
        <DetailRow label="Bus Number" value={selectedChild.busCode} />
        <DetailRow label="Registration" value={selectedChild.registrationNumber} />
        <DetailRow
          label={t('driverLabel')}
          value={`${selectedChild.driverName} (${selectedChild.driverPhoneMasked})`}
        />
        <DetailRow
          label={t('attendantLabel')}
          value={`${selectedChild.attendantName} (${selectedChild.attendantPhoneMasked})`}
        />
      </View>

      {/* Card 3: Assigned Stop & Schedule */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t('stopScheduleCard')}</Text>
        <DetailRow label={t('assignedStop')} value={selectedChild.pickupStopName} />
        <DetailRow label={t('landmarkLabel')} value={selectedChild.pickupLandmark} />
        <DetailRow label={t('morningPickup')} value={selectedChild.morningPickupTime} />
        <DetailRow label={t('afternoonDropoff')} value={selectedChild.afternoonDropTime} />
      </View>
    </ParentScreenContainer>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  navyHeader: {
    backgroundColor: PARENT_COLORS.navy,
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
    color: PARENT_COLORS.white,
    fontSize: 21,
    fontWeight: '800',
  },
  schoolName: {
    color: '#CBD5E1',
    fontSize: 13,
    marginTop: 3,
  },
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
    color: PARENT_COLORS.textMuted,
  },
  detailValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: PARENT_COLORS.text,
    textAlign: 'right',
  },
});
