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
  STOP_CHANGE_FORM_CONFIG,
} from '../../constants/parentConstants';
import { useParentTheme, useParentTranslation } from '../../hooks/useParentUi';
import {
  clearStopChangeError,
  createStopChangeRequestThunk,
  selectStopChangeMeta,
} from '../../store/slices/parentStopChangeSlice';
import { selectSelectedChild } from '../../store/slices/parentTrackingSlice';
import { PARENT_RADIUS, ParentColors } from '../../theme/parentTheme';
import { TripsAffected } from '../../types/parent.types';

export function PickupDropChangeScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { t } = useParentTranslation();
  const { colors } = useParentTheme();
  const selectedChild = useAppSelector(selectSelectedChild);
  const { submitting, error: apiError } = useAppSelector(selectStopChangeMeta);
  const styles = useMemo(() => createStyles(colors), [colors]);

  const todayIso = useMemo(() => getTodayLocalIsoDate(), []);
  const [tripsAffected, setTripsAffected] = useState<TripsAffected>(
    STOP_CHANGE_FORM_CONFIG.DEFAULT_TRIP
  );
  const [effectiveDate, setEffectiveDate] = useState(todayIso);
  const [temporaryStop, setTemporaryStop] = useState('');
  const [authorizedReceiver, setAuthorizedReceiver] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{
    effectiveDate?: string;
    temporaryStop?: string;
    authorizedReceiver?: string;
    reason?: string;
  }>({});

  useEffect(() => {
    dispatch(clearStopChangeError());
    return () => {
      dispatch(clearStopChangeError());
    };
  }, [dispatch]);

  const handleSubmit = async () => {
    const trimmedDate = effectiveDate.trim();
    const trimmedStop = temporaryStop.trim();
    const trimmedReceiver = authorizedReceiver.trim();
    const trimmedReason = reason.trim();

    const nextErrors: typeof errors = {};
    if (!STOP_CHANGE_FORM_CONFIG.DATE_REGEX.test(trimmedDate)) {
      nextErrors.effectiveDate = STOP_CHANGE_FORM_CONFIG.ERROR_DATE_FORMAT;
    }
    if (trimmedStop.length < STOP_CHANGE_FORM_CONFIG.TEMP_STOP_MIN_LENGTH) {
      nextErrors.temporaryStop = STOP_CHANGE_FORM_CONFIG.ERROR_TEMP_STOP_MIN;
    }
    if (trimmedReceiver.length < STOP_CHANGE_FORM_CONFIG.RECEIVER_MIN_LENGTH) {
      nextErrors.authorizedReceiver = STOP_CHANGE_FORM_CONFIG.ERROR_RECEIVER_MIN;
    }
    if (trimmedReason.length < STOP_CHANGE_FORM_CONFIG.REASON_MIN_LENGTH) {
      nextErrors.reason = STOP_CHANGE_FORM_CONFIG.ERROR_REASON_MIN;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !selectedChild) return;

    try {
      await dispatch(
        createStopChangeRequestThunk({
          childId: selectedChild.id,
          tripsAffected,
          effectiveDate: trimmedDate,
          temporaryStop: trimmedStop,
          authorizedReceiver: trimmedReceiver,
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
        <ParentHeaderBar title={t('pickupDropChangeTitle')} onBack={() => navigation.goBack()} />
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
      <ParentHeaderBar title={t('pickupDropChangeTitle')} onBack={() => navigation.goBack()} />
      <ChildSelectorBar />

      <View style={styles.formCard}>
        <Text style={styles.label}>{t('tripsAffected')}</Text>
        <View style={styles.pillRow}>
          {STOP_CHANGE_FORM_CONFIG.TRIPS_OPTIONS.map((opt) => {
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
          placeholder={todayIso}
          errorText={errors.effectiveDate}
        />

        <ParentInput
          label={t('temporaryStop')}
          value={temporaryStop}
          onChangeText={setTemporaryStop}
          placeholder={STOP_CHANGE_FORM_CONFIG.TEMP_STOP_PLACEHOLDER}
          errorText={errors.temporaryStop}
        />

        <ParentInput
          label={t('authorizedReceiver')}
          value={authorizedReceiver}
          onChangeText={setAuthorizedReceiver}
          placeholder={STOP_CHANGE_FORM_CONFIG.RECEIVER_PLACEHOLDER}
          errorText={errors.authorizedReceiver}
        />

        <ParentInput
          label={t('reasonLabel')}
          value={reason}
          onChangeText={setReason}
          placeholder={STOP_CHANGE_FORM_CONFIG.REASON_PLACEHOLDER}
          multiline
          numberOfLines={3}
          style={styles.multilineInput}
          errorText={errors.reason}
        />

        {apiError ? <Text style={styles.apiErrorText}>{apiError}</Text> : null}

        <ParentButton
          title={t('submitRequest')}
          variant="accent"
          loading={submitting}
          onPress={handleSubmit}
        />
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
  });
