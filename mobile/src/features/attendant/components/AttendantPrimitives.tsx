import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../../core/theme/colors';
import { StatusBadge } from '../../../shared/components/UI';
import {
  AttendantStudent,
  AttendantTransportRequest,
  BoardingStatus,
} from '../types/attendant.types';

export function isRequestForTripType(
  tripsAffected: 'Both' | 'Morning Only' | 'Afternoon Only',
  tripType: 'morning_pickup' | 'afternoon_drop'
): boolean {
  if (tripsAffected === 'Both') return true;
  if (tripType === 'morning_pickup') return tripsAffected === 'Morning Only';
  return tripsAffected === 'Afternoon Only';
}

export function isRequestCompletedToday(
  req: AttendantTransportRequest,
  student?: AttendantStudent
): boolean {
  if (!req.isToday || !student) return false;
  if (req.type === 'pickup_change' && student.boardingStatus === 'dropped') return true;
  if (req.type === 'leave' && student.boardingStatus === 'absent') return true;
  return false;
}

export type BannerTone = 'success' | 'warning' | 'danger' | 'info';

export function getBoardingTone(status: BoardingStatus): BannerTone {
  if (status === 'boarded') return 'success';
  if (status === 'dropped') return 'info';
  if (status === 'absent') return 'danger';
  return 'warning';
}

const BANNER_THEME: Record<BannerTone, { bg: string; border: string; text: string }> = {
  success: { bg: COLORS.successBg, border: `${COLORS.success}55`, text: '#6EE7B7' },
  warning: { bg: COLORS.warningBg, border: `${COLORS.warning}55`, text: '#FCD34D' },
  danger: { bg: COLORS.dangerBg, border: `${COLORS.danger}55`, text: '#FCA5A5' },
  info: { bg: COLORS.infoBg, border: `${COLORS.info}55`, text: '#93C5FD' },
};

export function StatusBanner({ message, tone }: { message: string; tone: BannerTone }) {
  const palette = BANNER_THEME[tone];
  return (
    <View
      style={[
        styles.banner,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.bannerText, { color: palette.text }]}>{message}</Text>
    </View>
  );
}

export function CallParentChip({ phone, label = 'Call Parent' }: { phone: string; label?: string }) {
  if (!phone) return null;
  return (
    <TouchableOpacity style={styles.callChip} onPress={() => callPhoneNumber(phone)}>
      <Ionicons name="call" size={14} color={COLORS.success} />
      <Text style={styles.callChipText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function StudentStatusBadge({ status }: { status: BoardingStatus }) {
  return <StatusBadge label={status} tone={getBoardingTone(status)} />;
}

export function ScreenTopBar({
  title,
  subtitle,
  onBack,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <View style={styles.topBar}>
      <View style={styles.topLeft}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={COLORS.text} />
          </TouchableOpacity>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>{title}</Text>
          {subtitle ? <Text style={styles.topSub}>{subtitle}</Text> : null}
        </View>
      </View>
      {rightAction}
    </View>
  );
}

export function callPhoneNumber(phone: string) {
  const cleaned = phone.replace(/[^+\d]/g, '');
  if (cleaned) {
    Linking.openURL(`tel:${cleaned}`).catch(() => {});
  }
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '800',
  },
  topSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '600',
  },
  callChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: `${COLORS.success}55`,
  },
  callChipText: {
    color: '#6EE7B7',
    fontSize: 12,
    fontWeight: '700',
  },
});
