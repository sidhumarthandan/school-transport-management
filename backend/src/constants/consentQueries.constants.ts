export const CONSENT_QUERIES = {
  GET_CONSENT_BY_PARENT: `
    SELECT
      pc.id,
      pc.school_id AS schoolId,
      pc.parent_id AS parentId,
      pc.consent_version AS consentVersion,
      pc.status,
      pc.allow_live_tracking AS allowLiveTracking,
      pc.allow_attendance_alerts AS allowAttendanceAlerts,
      pc.allow_notifications AS allowNotifications,
      pc.accepted_at AS acceptedAt,
      pc.withdrawn_at AS withdrawnAt,
      pc.updated_at AS updatedAt
    FROM parental_consents pc
    WHERE pc.parent_id = ? AND pc.school_id = ?
    LIMIT 1
  `,

  SCHOOL_CONTACT_FOR_CONSENT: `
    SELECT name AS schoolName, campus_name AS campusName, emergency_phone AS grievancePhone
    FROM schools
    WHERE id = ?
    LIMIT 1
  `,

  GET_CONSENT_HISTORY: `
    SELECT
      id,
      action,
      consent_version AS consentVersion,
      details,
      created_at AS createdAt
    FROM parental_consent_logs
    WHERE parent_id = ? AND school_id = ?
    ORDER BY id DESC
    LIMIT ?
  `,

  UPSERT_CONSENT_ACCEPTED: `
    INSERT INTO parental_consents
      (school_id, parent_id, consent_version, status, allow_live_tracking, allow_attendance_alerts, allow_notifications, accepted_at, withdrawn_at)
    VALUES (?, ?, ?, 'accepted', ?, ?, ?, NOW(), NULL)
    ON DUPLICATE KEY UPDATE
      consent_version = VALUES(consent_version),
      status = 'accepted',
      allow_live_tracking = VALUES(allow_live_tracking),
      allow_attendance_alerts = VALUES(allow_attendance_alerts),
      allow_notifications = VALUES(allow_notifications),
      accepted_at = NOW(),
      withdrawn_at = NULL
  `,

  UPSERT_CONSENT_WITHDRAWN: `
    INSERT INTO parental_consents
      (school_id, parent_id, consent_version, status, allow_live_tracking, allow_attendance_alerts, allow_notifications, withdrawn_at)
    VALUES (?, ?, ?, 'withdrawn', 0, 0, 0, NOW())
    ON DUPLICATE KEY UPDATE
      status = 'withdrawn',
      allow_live_tracking = 0,
      allow_attendance_alerts = 0,
      allow_notifications = 0,
      withdrawn_at = NOW()
  `,

  INSERT_CONSENT_LOG: `
    INSERT INTO parental_consent_logs (school_id, parent_id, action, consent_version, details)
    VALUES (?, ?, ?, ?, ?)
  `,
} as const;
