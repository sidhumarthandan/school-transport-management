export type UserRole = 'admin' | 'driver' | 'attendant' | 'parent';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  schoolId: number;
  schoolName: string;
  campusName: string;
  roles: UserRole[];
  activeRole: UserRole;
  mustChangePassword: boolean;
}

export interface VerificationInfo {
  codeSentTo: string;
  emailSent: boolean;
  emailWarning?: string;
  devVerificationCode?: string;
}

export type AuthStackParamList = {
  Login: { prefillIdentifier?: string; bannerMessage?: string } | undefined;
  ForgotPassword: { initialIdentifier?: string } | undefined;
  ResetPassword: { identifier?: string; devResetCode?: string } | undefined;
};
