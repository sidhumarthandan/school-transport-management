export const NOTIFICATION_QUERIES = {
  LIST_PARENT_ALERTS: `
    SELECT
      a.id,
      a.category,
      a.severity,
      a.title,
      a.message,
      a.student_id AS studentId,
      s.full_name AS childName,
      COALESCE(v.bus_code, r.code, '') AS busCode,
      r.code AS routeCode,
      a.created_at AS createdAt,
      CASE
        WHEN ar.is_read = 1 THEN 1
        ELSE 0
      END AS isRead
    FROM alerts a
    LEFT JOIN alert_recipients ar
      ON ar.alert_id = a.id AND ar.user_id = ?
    LEFT JOIN students s
      ON s.id = a.student_id
    LEFT JOIN routes r
      ON r.id = COALESCE(a.route_id, s.route_id)
    LEFT JOIN vehicles v
      ON v.id = COALESCE(s.vehicle_id, r.vehicle_id)
    WHERE a.school_id = ?
      AND (
        ar.user_id = ?
        OR (
          a.role_target IN (?, ?)
          AND (
            a.route_id IS NULL
            OR EXISTS (
              SELECT 1
              FROM students st
              LEFT JOIN users pu ON pu.id = ?
              WHERE st.school_id = a.school_id
                AND st.route_id = a.route_id
                AND (
                  st.parent_id = ?
                  OR (pu.email IS NOT NULL AND pu.email != '' AND LOWER(st.parent_email) = LOWER(pu.email))
                  OR (pu.phone IS NOT NULL AND pu.phone != '' AND st.parent_phone = pu.phone)
                )
            )
          )
        )
      )
      AND (? IS NULL OR a.student_id IS NULL OR a.student_id = ?)
    ORDER BY a.id DESC
    LIMIT ?
  `,

  VERIFY_ALERT_FOR_PARENT: `
    SELECT a.id
    FROM alerts a
    LEFT JOIN alert_recipients ar
      ON ar.alert_id = a.id AND ar.user_id = ?
    WHERE a.id = ?
      AND a.school_id = ?
      AND (ar.user_id = ? OR a.role_target IN (?, ?))
    LIMIT 1
  `,

  UPSERT_ALERT_READ: `
    INSERT INTO alert_recipients (school_id, alert_id, user_id, is_read, read_at)
    VALUES (?, ?, ?, 1, NOW())
    ON DUPLICATE KEY UPDATE
      is_read = 1,
      read_at = COALESCE(read_at, NOW())
  `,

  MARK_EXISTING_RECIPIENTS_READ: `
    UPDATE alert_recipients
    SET is_read = 1, read_at = COALESCE(read_at, NOW())
    WHERE school_id = ? AND user_id = ? AND is_read = 0
  `,

  INSERT_MISSING_BROADCAST_RECIPIENTS_READ: `
    INSERT IGNORE INTO alert_recipients (school_id, alert_id, user_id, is_read, read_at)
    SELECT a.school_id, a.id, ?, 1, NOW()
    FROM alerts a
    WHERE a.school_id = ? AND a.role_target IN (?, ?)
  `,

  GET_PREFERENCES: `
    SELECT
      approaching_stop AS approachingStop,
      boarding_dropoff AS boardingDropoff,
      delays_emergencies AS delaysEmergencies,
      offline_morning_reminder AS offlineMorningReminder,
      preferred_language AS preferredLanguage
    FROM parent_notification_preferences
    WHERE user_id = ? AND school_id = ?
    LIMIT 1
  `,

  UPSERT_PREFERENCES: `
    INSERT INTO parent_notification_preferences (
      user_id,
      school_id,
      approaching_stop,
      boarding_dropoff,
      delays_emergencies,
      offline_morning_reminder,
      preferred_language
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      approaching_stop = VALUES(approaching_stop),
      boarding_dropoff = VALUES(boarding_dropoff),
      delays_emergencies = VALUES(delays_emergencies),
      offline_morning_reminder = VALUES(offline_morning_reminder),
      preferred_language = VALUES(preferred_language)
  `,

  UPSERT_DEVICE: `
    INSERT INTO user_devices (
      school_id,
      user_id,
      push_token,
      platform,
      language,
      is_active,
      last_seen_at
    )
    VALUES (?, ?, ?, ?, ?, 1, NOW())
    ON DUPLICATE KEY UPDATE
      platform = VALUES(platform),
      language = VALUES(language),
      is_active = 1,
      last_seen_at = NOW()
  `,

  SYNC_DEVICE_LANGUAGE_FOR_USER: `
    UPDATE user_devices
    SET language = ?
    WHERE user_id = ? AND school_id = ? AND is_active = 1
  `,

  DEACTIVATE_DEVICE: `
    UPDATE user_devices
    SET is_active = 0
    WHERE user_id = ? AND school_id = ? AND push_token = ?
  `,

  DEACTIVATE_ALL_DEVICES_FOR_USER: `
    UPDATE user_devices
    SET is_active = 0
    WHERE user_id = ? AND school_id = ?
  `,

  DEACTIVATE_DEVICE_BY_TOKEN: `
    UPDATE user_devices
    SET is_active = 0
    WHERE push_token = ?
  `,

  GET_ACTIVE_DEVICES_FOR_USER: `
    SELECT id, push_token AS pushToken, platform, language
    FROM user_devices
    WHERE user_id = ? AND school_id = ? AND is_active = 1
  `,

  GET_CONSENT_AND_PREFS_FOR_USER: `
    SELECT
      pc.status AS consentStatus,
      pc.allow_attendance_alerts AS allowAttendanceAlerts,
      pc.allow_notifications AS allowNotifications,
      COALESCE(pnp.approaching_stop, 1) AS approachingStop,
      COALESCE(pnp.boarding_dropoff, 1) AS boardingDropoff,
      COALESCE(pnp.delays_emergencies, 1) AS delaysEmergencies,
      COALESCE(pnp.offline_morning_reminder, 1) AS offlineMorningReminder,
      COALESCE(pnp.preferred_language, 'en') AS preferredLanguage
    FROM users u
    LEFT JOIN parental_consents pc ON pc.parent_id = u.id AND pc.school_id = u.school_id
    LEFT JOIN parent_notification_preferences pnp ON pnp.user_id = u.id AND pnp.school_id = u.school_id
    WHERE u.id = ? AND u.school_id = ?
    LIMIT 1
  `,

  CHECK_EVENT_DISPATCHED: `
    SELECT id
    FROM notification_logs
    WHERE event_key = ? AND user_id = ?
    LIMIT 1
  `,

  INSERT_ALERT: `
    INSERT INTO alerts (
      school_id,
      role_target,
      category,
      student_id,
      route_id,
      trip_id,
      created_by,
      title,
      message,
      severity
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,

  INSERT_ALERT_RECIPIENT: `
    INSERT IGNORE INTO alert_recipients (school_id, alert_id, user_id, is_read)
    VALUES (?, ?, ?, 0)
  `,

  INSERT_NOTIFICATION_LOG: `
    INSERT IGNORE INTO notification_logs (
      school_id,
      user_id,
      alert_id,
      channel,
      category,
      event_key,
      status,
      provider_message_id,
      error_message
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,

  LIST_CONSENTED_PARENTS_FOR_TARGET: `
    SELECT DISTINCT u.id AS userId
    FROM users u
    JOIN parental_consents pc ON pc.parent_id = u.id AND pc.school_id = u.school_id
    WHERE u.school_id = ?
      AND u.role = 'parent'
      AND u.is_active = 1
      AND pc.status = 'accepted'
      AND (
        ? IS NULL
        OR EXISTS (
          SELECT 1
          FROM students s
          WHERE s.school_id = u.school_id
            AND s.route_id = ?
            AND (
              s.parent_id = u.id
              OR (u.email != '' AND LOWER(s.parent_email) = LOWER(u.email))
              OR (u.phone != '' AND s.parent_phone = u.phone)
            )
        )
      )
  `,

  LIST_PARENTS_WITH_CHILD_FOR_ROUTE_STOP: `
    SELECT DISTINCT
      u.id AS userId,
      s.id AS studentId,
      s.full_name AS studentName
    FROM students s
    JOIN users u
      ON u.school_id = s.school_id
      AND u.role = 'parent'
      AND u.is_active = 1
      AND (
        s.parent_id = u.id
        OR (u.email != '' AND LOWER(s.parent_email) = LOWER(u.email))
        OR (u.phone != '' AND s.parent_phone = u.phone)
      )
    WHERE s.school_id = ?
      AND s.route_id = ?
      AND s.pickup_stop_id = ?
  `,

  LIST_ADMIN_ANNOUNCEMENTS: `
    SELECT
      a.id,
      a.category,
      a.severity,
      a.title,
      a.message,
      a.route_id AS routeId,
      r.code AS routeCode,
      r.name AS routeName,
      a.created_at AS createdAt,
      COUNT(DISTINCT ar.id) AS recipientCount,
      SUM(CASE WHEN ar.is_read = 1 THEN 1 ELSE 0 END) AS readCount
    FROM alerts a
    LEFT JOIN routes r ON r.id = a.route_id
    LEFT JOIN alert_recipients ar ON ar.alert_id = a.id
    WHERE a.school_id = ?
      AND a.role_target IN (?, ?)
      AND a.created_by IS NOT NULL
    GROUP BY a.id, a.category, a.severity, a.title, a.message, a.route_id, r.code, r.name, a.created_at
    ORDER BY a.id DESC
    LIMIT ?
  `,

  LIST_ADMIN_NOTIFICATION_LOGS: `
    SELECT
      nl.id,
      nl.channel,
      nl.category,
      nl.status,
      nl.provider_message_id AS providerMessageId,
      nl.error_message AS errorMessage,
      nl.created_at AS createdAt,
      u.full_name AS parentName,
      a.title AS alertTitle
    FROM notification_logs nl
    JOIN users u ON u.id = nl.user_id
    LEFT JOIN alerts a ON a.id = nl.alert_id
    WHERE nl.school_id = ?
    ORDER BY nl.id DESC
    LIMIT ?
  `,
} as const;
