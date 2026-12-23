export const AUTH_QUERIES = {
  FIND_USER_BY_IDENTIFIER: `
    SELECT
      u.id,
      u.school_id,
      u.full_name,
      u.email,
      u.phone,
      u.password_hash,
      u.is_active,
      s.name AS school_name,
      s.campus_name
    FROM users u
    JOIN schools s ON s.id = u.school_id
    WHERE (LOWER(u.email) = LOWER(?) OR u.phone = ?)
    LIMIT 1
  `,

  FIND_USER_BY_ID: `
    SELECT
      u.id,
      u.school_id,
      u.full_name,
      u.email,
      u.phone,
      u.is_active,
      s.name AS school_name,
      s.campus_name
    FROM users u
    JOIN schools s ON s.id = u.school_id
    WHERE u.id = ?
    LIMIT 1
  `,

  GET_USER_ROLES: `
    SELECT role, is_primary
    FROM user_roles
    WHERE user_id = ?
    ORDER BY is_primary DESC, id ASC
  `,

  INVALIDATE_ACTIVE_RESETS: `
    UPDATE password_resets
    SET used_at = NOW()
    WHERE user_id = ? AND used_at IS NULL
  `,

  INSERT_PASSWORD_RESET: `
    INSERT INTO password_resets (user_id, reset_code, expires_at)
    VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))
  `,

  FIND_VALID_RESET: `
    SELECT id
    FROM password_resets
    WHERE user_id = ? AND reset_code = ? AND used_at IS NULL AND expires_at > NOW()
    ORDER BY id DESC
    LIMIT 1
  `,

  UPDATE_USER_PASSWORD: `
    UPDATE users SET password_hash = ? WHERE id = ?
  `,

  MARK_RESET_USED: `
    UPDATE password_resets SET used_at = NOW() WHERE id = ?
  `,
} as const;
