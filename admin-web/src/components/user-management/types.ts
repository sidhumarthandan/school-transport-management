export type UserRole = 'admin' | 'driver' | 'attendant' | 'parent';

export interface ManagedUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  isSuperAdmin: boolean;
  mustChangePassword: boolean;
  isActive: boolean;
  createdAt?: string;
}

export interface RoleOption {
  value: UserRole;
  label: string;
}
