import { z } from 'zod';
import { PARENT_API_MESSAGES } from '../../constants/api.constants';
import { LEAVE_REQUEST_CONSTRAINTS } from '../../constants/domain.constants';

export function isValidIsoCalendarDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export function createIsoDateFieldSchema() {
  return z
    .string()
    .trim()
    .regex(
      LEAVE_REQUEST_CONSTRAINTS.DATE_FORMAT_REGEX,
      PARENT_API_MESSAGES.INVALID_LEAVE_DATE_FORMAT
    )
    .refine(isValidIsoCalendarDate, PARENT_API_MESSAGES.INVALID_CALENDAR_DATE);
}
