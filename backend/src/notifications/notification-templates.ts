import { SupportedLanguage } from './notifications.types';

export interface LocalizedNotificationCopy {
  en: { title: string; message: string };
  ta: { title: string; message: string };
}

export function pickLocalizedText(
  copy: LocalizedNotificationCopy,
  language: SupportedLanguage
): { title: string; message: string } {
  return language === 'ta' ? copy.ta : copy.en;
}

export function buildStopArrivedCopy(params: {
  busCode: string;
  stopName: string;
  nextStopName: string | null;
}): LocalizedNotificationCopy {
  const busLabel = params.busCode || 'School Bus';
  return {
    en: {
      title: `Bus Arrived at ${params.stopName}`,
      message: params.nextStopName
        ? `${busLabel} reached ${params.stopName}. Next stop: ${params.nextStopName}.`
        : `${busLabel} reached ${params.stopName} (final stop).`,
    },
    ta: {
      title: `${params.stopName} நிறுத்தத்திற்கு பேருந்து வந்தது`,
      message: params.nextStopName
        ? `${busLabel} பேருந்து ${params.stopName} நிறுத்தத்தை அடைந்தது. அடுத்த நிறுத்தம்: ${params.nextStopName}.`
        : `${busLabel} பேருந்து ${params.stopName} (இறுதி நிறுத்தம்) அடைந்தது.`,
    },
  };
}

export function buildStopChangeReviewedCopy(params: {
  childName: string;
  decision: 'approved' | 'rejected';
  effectiveDate: string;
  temporaryStop: string;
  adminRemarks?: string | null;
}): LocalizedNotificationCopy {
  const isApproved = params.decision === 'approved';
  const remarkSuffix = params.adminRemarks ? ` Note: ${params.adminRemarks}` : '';
  const tamilRemarkSuffix = params.adminRemarks ? ` குறிப்பு: ${params.adminRemarks}` : '';

  return {
    en: {
      title: isApproved ? 'Stop Change Request Approved' : 'Stop Change Request Rejected',
      message: `${params.childName}'s temporary stop (${params.temporaryStop}) on ${params.effectiveDate} was ${params.decision}.${remarkSuffix}`,
    },
    ta: {
      title: isApproved
        ? 'நிறுத்த மாற்றக் கோரிக்கை ஏற்கப்பட்டது'
        : 'நிறுத்த மாற்றக் கோரிக்கை நிராகரிக்கப்பட்டது',
      message: `${params.childName} மாணவரின் ${params.effectiveDate} அன்றைய தற்காலிக நிறுத்த (${params.temporaryStop}) கோரிக்கை ${isApproved ? 'ஏற்கப்பட்டது' : 'நிராகரிக்கப்பட்டது'}.${tamilRemarkSuffix}`,
    },
  };
}

export function buildBoardingStatusCopy(params: {
  studentName: string;
  status: 'boarded' | 'dropped';
  stopName: string;
  busCode: string;
}): LocalizedNotificationCopy {
  const isBoarded = params.status === 'boarded';
  const busLabel = params.busCode || 'School Bus';

  return {
    en: {
      title: isBoarded
        ? `${params.studentName} Boarded ${busLabel}`
        : `${params.studentName} Deboarded Safely`,
      message: isBoarded
        ? `${params.studentName} boarded ${busLabel} at ${params.stopName}.`
        : `${params.studentName} safely got down from ${busLabel} (${params.stopName}).`,
    },
    ta: {
      title: isBoarded
        ? `${params.studentName} ${busLabel} பேருந்தில் ஏறினார்`
        : `${params.studentName} பாதுகாப்பாக இறங்கினார்`,
      message: isBoarded
        ? `${params.studentName} ${params.stopName} நிறுத்தத்தில் ${busLabel} பேருந்தில் ஏறினார்.`
        : `${params.studentName} ${busLabel} பேருந்திலிருந்து பாதுகாப்பாக இறங்கினார் (${params.stopName}).`,
    },
  };
}
