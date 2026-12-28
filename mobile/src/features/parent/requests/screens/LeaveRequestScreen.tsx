import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppDispatch, useAppSelector } from '../../../../store/hooks';
import {
  ChildSelectorBar,
  ParentButton,
  ParentEmptyState,
  ParentHeaderBar,
  ParentInput,
  ParentScreenContainer,
} from '../../components/ParentPrimitives';
import {
  getTodayLocalIsoDate,
  LEAVE_FORM_CONFIG,
} from '../../constants/parentConstants';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  clearLeaveRequestsError,
  createLeaveRequestThunk,
  selectLeaveRequestsMeta,
} from '../../store/slices/parentLeaveRequestsSlice';
import { selectSelectedChild } from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { TripsAffected } from '../../types/parent.types';

export function LeaveRequestScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const { submitting, error: apiError } = useAppSelector(selectLeaveRequestsMeta);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const todayIso = useMemo(() => getTodayLocalIsoDate(), []);
  const [tripsAffected, setTripsAffected] = useState<TripsAffected>(
    LEAVE_FORM_CONFIG.TRIPS_OPTIONS[0]
  );
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{
    startDate?: string;
    endDate?: string;
    reason?: string;
  }>({});

  useEffect(() => {
    dispatch(clearLeaveRequestsError());
    return () => {
      dispatch(clearLeaveRequestsError());
    };
  }, [dispatch]);

  const handleSubmit = async () => {
    const trimmedStart = startDate.trim();
    const trimmedEnd = endDate.trim();
    const trimmedReason = reason.trim();

    const nextErrors: typeof errors = {};
    if (!LEAVE_FORM_CONFIG.DATE_REGEX.test(trimmedStart)) {
      nextErrors.startDate = LEAVE_FORM_CONFIG.ERROR_DATE_FORMAT;
    }
    if (!LEAVE_FORM_CONFIG.DATE_REGEX.test(trimmedEnd)) {
      nextErrors.endDate = LEAVE_FORM_CONFIG.ERROR_DATE_FORMAT;
    } else if (!nextErrors.startDate && trimmedEnd < trimmedStart) {
      nextErrors.endDate = LEAVE_FORM_CONFIG.ERROR_DATE_RANGE;
    }
    if (trimmedReason.length < LEAVE_FORM_CONFIG.REASON_MIN_LENGTH) {
      nextErrors.reason = LEAVE_FORM_CONFIG.ERROR_REASON_MIN;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !selectedChild) return;

    try {
      await dispatch(
        createLeaveRequestThunk({
          childId: selectedChild.id,
          tripsAffected,
          startDate: trimmedStart,
          endDate: trimmedEnd,
          reason: trimmedReason,
        })
      ).unwrap();
      navigation.goBack();
    } catch {
      // API error surfaced via Redux state
    }
  };

  if (!selectedChild) {
    return (
      <ParentScreenContainer>
        <ParentHeaderBar title={t('leaveRequestTitle')} onBack={() => navigation.goBack()} />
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
      <ParentHeaderBar title={t('leaveRequestTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

      <View style={styles.formCard}>
        <Text style={styles.label}>{t('tripsAffected')}</Text>
        <View style={styles.pillRow}>
          {LEAVE_FORM_CONFIG.TRIPS_OPTIONS.map((opt) => {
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
          label={t('startDate')}
          value={startDate}
          onChangeText={setStartDate}
          placeholder={todayIso}
          errorText={errors.startDate}
        />

        <ParentInput
          label={t('endDate')}
          value={endDate}
          onChangeText={setEndDate}
          placeholder={todayIso}
          errorText={errors.endDate}
        />

        <ParentInput
          label={t('reasonLabel')}
          value={reason}
          onChangeText={setReason}
          placeholder={LEAVE_FORM_CONFIG.REASON_PLACEHOLDER}
          multiline
          numberOfLines={3}
          style={styles.multilineInput}
          errorText={errors.reason}
        />

        {apiError ? <Text style={styles.apiErrorText}>{apiError}</Text> : null}

        <Text style={styles.instantNote}>{t('leaveInstantNote')}</Text>

        <ParentButton title={t('submitRequest')} loading={submitting} onPress={handleSubmit} />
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
    apiErrorText: {
      color: colors.error,
      fontSize: 13,
      fontWeight: '600',
      marginBottom: 10,
    },
    instantNote: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
      marginBottom: 12,
    },
  });
