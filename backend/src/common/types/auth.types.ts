import { UserRole } from '../constants/domain.constants';

export interface AuthTokenPayload {
  userId: number;
  schoolId: number;
  email: string;
  roles: UserRole[];
  activeRole: UserRole;
}

export interface AuthenticatedRequest {
  headers: {
    authorization?: string;
    [key: string]: string | string[] | undefined;
  };
  user?: AuthTokenPayload;
}
