import { UserRole } from '../../types/navigation.types';

export const COLORS = {
  bg: '#070B14',
  surface: '#0F172A',
  surfaceElevated: '#162038',
  border: '#1E293B',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  danger: '#EF4444',
  dangerBg: '#2A1215',
  warning: '#F59E0B',
  warningBg: '#291D0B',
  success: '#10B981',
  successBg: '#09221A',
  info: '#3B82F6',
  infoBg: '#0B1A33',
};

export const ROLE_THEMES: Record<
  UserRole,
  { accent: string; softBg: string; label: string; subtitle: string }
> = {
  parent: {
    accent: '#3B82F6',
    softBg: '#0B172A',
    label: 'Parent Portal',
    subtitle: 'Track child boarding, bus ETA & alerts',
  },
  admin: {
    accent: '#8B5CF6',
    softBg: '#16102A',
    label: 'School Admin',
    subtitle: 'Operations overview, fleet & exceptions',
  },
  driver: {
    accent: '#10B981',
    softBg: '#081C15',
    label: 'Driver Console',
    subtitle: 'Assigned route, trip start & safety',
  },
  attendant: {
    accent: '#F59E0B',
    softBg: '#211608',
    label: 'Bus Attendant',
    subtitle: 'Stop-wise student boarding & attendance',
  },
};
