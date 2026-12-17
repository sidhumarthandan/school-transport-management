export type UserRole = 'admin' | 'driver' | 'attendant' | 'parent';

export interface AuthTokenPayload {
  userId: number;
  schoolId: number;
  email: string;
  roles: UserRole[];
  activeRole: UserRole;
}
