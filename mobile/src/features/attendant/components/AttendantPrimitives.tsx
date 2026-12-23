import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../../core/theme/colors';
import { StatusBadge } from '../../../shared/components/UI';
import { BoardingStatus } from '../types/attendant.types';

export function getBoardingTone(
  status: BoardingStatus
): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'boarded') return 'success';
  if (status === 'dropped') return 'info';
  if (status === 'absent') return 'danger';
  return 'warning';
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
});
