import { NotFoundException } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { PARENT_API_MESSAGES } from '../../constants/api.constants';
import { PARENT_HOME_QUERIES } from '../../constants/homeQueries.constants';
import { TRACKING_QUERIES } from '../../constants/trackingQueries.constants';
import { DatabaseService } from '../../database/database.service';

export interface ParentContactInfo {
  email: string;
  phone: string;
}

export interface ParentChildOwnership {
  id: number;
  schoolId: number;
  parentId: number | null;
  routeId: number;
  pickupStopId: number;
  etaMinutes: number;
}

/**
 * Fetches normalized parent email and phone used for fallback student ownership matching.
 */
export async function getParentContact(
  db: DatabaseService,
  parentId: number
): Promise<ParentContactInfo> {
  const [parentUser] = await db.query<RowDataPacket[]>(
    PARENT_HOME_QUERIES.PARENT_USER_CONTACT,
    [parentId]
  );
  return {
    email: parentUser?.email || '',
    phone: parentUser?.phone || '',
  };
}

/**
 * Verifies that a student belongs to the authenticated parent and returns the student's ownership metadata.
 */
export async function verifyParentChildOwnership(
  db: DatabaseService,
  parentId: number,
  schoolId: number,
  childId: number
): Promise<{ ownership: ParentChildOwnership; contact: ParentContactInfo }> {
  const contact = await getParentContact(db, parentId);
  const rows = await db.query<RowDataPacket[]>(TRACKING_QUERIES.VERIFY_CHILD_OWNERSHIP, [
    childId,
    schoolId,
    parentId,
    contact.email,
    contact.email,
    contact.phone,
    contact.phone,
  ]);

  const row = rows[0] as ParentChildOwnership | undefined;
  if (!row) {
    throw new NotFoundException(PARENT_API_MESSAGES.CHILD_NOT_FOUND);
  }

  return { ownership: row, contact };
}
