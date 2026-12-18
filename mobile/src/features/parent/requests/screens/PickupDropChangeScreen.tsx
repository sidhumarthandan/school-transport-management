import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ChildSelectorBar,
  ParentButton,
  ParentHeaderBar,
  ParentInput,
  ParentScreenContainer,
} from '../../components/ParentPrimitives';
import { useParent } from '../../store/ParentContext';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { TripsAffected } from '../../types/parent.types';

const TRIPS_OPTIONS: TripsAffected[] = ['Both', 'Morning Only', 'Afternoon Only'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function PickupDropChangeScreen() {
  const navigation = useNavigation();
  const { t, colors, selectedChild, submitPickupDropRequest } = useParent();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [tripsAffected, setTripsAffected] = useState<TripsAffected>('Morning Only');
  const [effectiveDate, setEffectiveDate] = useState('2026-12-18');
  const [temporaryStop, setTemporaryStop] = useState('');
  const [authorizedReceiver, setAuthorizedReceiver] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{
    effectiveDate?: string;
    temporaryStop?: string;
    authorizedReceiver?: string;
    reason?: string;
  }>({});

  const handleSubmit = () => {
    const nextErrors: typeof errors = {};
    if (!DATE_RE.test(effectiveDate.trim())) nextErrors.effectiveDate = 'Use YYYY-MM-DD format';
    if (temporaryStop.trim().length < 3) nextErrors.temporaryStop = 'Enter the temporary stop name';
    if (authorizedReceiver.trim().length < 4) {
      nextErrors.authorizedReceiver = 'Enter authorized receiver name and phone';
    }
    if (reason.trim().length < 5) nextErrors.reason = 'Please enter a brief reason';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !selectedChild) return;

    submitPickupDropRequest({
      childId: selectedChild.id,
      tripsAffected,
      effectiveDate: effectiveDate.trim(),
      temporaryStop,
      authorizedReceiver,
      reason,
    });
    navigation.goBack();
  };

  return (
    <ParentScreenContainer>
      <ParentHeaderBar title={t('pickupDropChangeTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

      <View style={styles.formCard}>
        <Text style={styles.label}>{t('tripsAffected')}</Text>
        <View style={styles.pillRow}>
          {TRIPS_OPTIONS.map((opt) => {
            const active = tripsAffected === opt;
            return (
              <TouchableOpacity
                key={opt}
                onPress={() => setTripsAffected(opt)}
                style={[styles.pill, active && styles.pillActive]}
              >
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ParentInput
          label={t('effectiveDate')}
          value={effectiveDate}
          onChangeText={setEffectiveDate}
          placeholder="2026-12-18"
          errorText={errors.effectiveDate}
        />

        <ParentInput
          label={t('temporaryStop')}
          value={temporaryStop}
          onChangeText={setTemporaryStop}
          placeholder="e.g. Shanthi Colony Gate"
          errorText={errors.temporaryStop}
        />

        <ParentInput
          label={t('authorizedReceiver')}
          value={authorizedReceiver}
          onChangeText={setAuthorizedReceiver}
          placeholder="e.g. Lakshmi Krishnan (+91 98400 11223)"
          errorText={errors.authorizedReceiver}
        />

        <ParentInput
          label={t('reasonLabel')}
          value={reason}
          onChangeText={setReason}
          placeholder="e.g. Staying with grandparent for the day"
          multiline
          numberOfLines={3}
          style={styles.multilineInput}
          errorText={errors.reason}
        />

        <ParentButton title={t('submitRequest')} variant="accent" onPress={handleSubmit} />
      </View>
    </ParentScreenContainer>
  );
}

const createStyles = (colors: ParentColors) =>
  StyleSheet.create({
    formCard: {
      backgroundColor: colors.surface,
      borderRadius: PARENT_RADIUS.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 8,
    },
    pillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginBottom: 16,
    },
    pill: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: PARENT_RADIUS.pill,
      backgroundColor: colors.mutedSurface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pillActive: {
      backgroundColor: colors.amber,
      borderColor: colors.amber,
    },
    pillText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
    pillTextActive: { color: colors.amberOn },
    multilineInput: {
      minHeight: 84,
      textAlignVertical: 'top',
    },
  });
