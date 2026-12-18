import { Request } from 'express';

export type UserRole = 'admin' | 'driver' | 'attendant' | 'parent';

export interface AuthTokenPayload {
  userId: number;
  schoolId: number;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
  isSuperAdmin?: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}
