import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppThemeMode = 'dark' | 'light';
export type AppLanguage = 'en' | 'ta';

export interface AppThemeColors {
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  danger: string;
  dangerBg: string;
  warning: string;
  warningBg: string;
  success: string;
  successBg: string;
  info: string;
  infoBg: string;
  amber: string;
  amberOn: string;
  trackActive: string;
}

export const DARK_THEME: AppThemeColors = {
  bg: '#090E17',
  surface: '#111827',
  surfaceElevated: '#1F2937',
  border: '#1F2937',
  text: '#F9FAFB',
  textMuted: '#9CA3AF',
  danger: '#EF4444',
  dangerBg: 'rgba(239, 68, 68, 0.14)',
  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.16)',
  success: '#22C55E',
  successBg: 'rgba(34, 197, 94, 0.14)',
  info: '#3B82F6',
  infoBg: 'rgba(59, 130, 246, 0.14)',
  amber: '#F59E0B',
  amberOn: '#111827',
  trackActive: '#334155',
};

// WCAG AA contrast-checked light palette
export const LIGHT_THEME: AppThemeColors = {
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#F1F5F9',
  border: '#CBD5E1',
  text: '#0F172A',
  textMuted: '#475569',
  danger: '#DC2626',
  dangerBg: 'rgba(220, 38, 38, 0.1)',
  warning: '#B45309',
  warningBg: 'rgba(245, 158, 11, 0.16)',
  success: '#15803D',
  successBg: 'rgba(21, 128, 61, 0.1)',
  info: '#1D4ED8',
  infoBg: 'rgba(29, 78, 216, 0.1)',
  amber: '#F59E0B',
  amberOn: '#111827',
  trackActive: '#CBD5E1',
};

const STORAGE_KEY = 'school_transport_app_prefs_v1';

interface AppPreferencesValue {
  themeMode: AppThemeMode;
  language: AppLanguage;
  colors: AppThemeColors;
  setThemeMode: (mode: AppThemeMode) => void;
  setLanguage: (lang: AppLanguage) => void;
}

const AppPreferencesContext = createContext<AppPreferencesValue | undefined>(undefined);

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<AppThemeMode>('dark');
  const [language, setLanguageState] = useState<AppLanguage>('en');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as { themeMode?: AppThemeMode; language?: AppLanguage };
        if (parsed.themeMode === 'dark' || parsed.themeMode === 'light') {
          setThemeModeState(parsed.themeMode);
        }
        if (parsed.language === 'en' || parsed.language === 'ta') {
          setLanguageState(parsed.language);
        }
      })
      .catch(() => undefined);
  }, []);

  const persist = useCallback((nextTheme: AppThemeMode, nextLang: AppLanguage) => {
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ themeMode: nextTheme, language: nextLang })
    ).catch(() => undefined);
  }, []);

  const setThemeMode = useCallback(
    (mode: AppThemeMode) => {
      setThemeModeState(mode);
      persist(mode, language);
    },
    [language, persist]
  );

  const setLanguage = useCallback(
    (lang: AppLanguage) => {
      setLanguageState(lang);
      persist(themeMode, lang);
    },
    [themeMode, persist]
  );

  return (
    <AppPreferencesContext.Provider
      value={{
        themeMode,
        language,
        colors: themeMode === 'light' ? LIGHT_THEME : DARK_THEME,
        setThemeMode,
        setLanguage,
      }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const ctx = useContext(AppPreferencesContext);
  if (!ctx) {
    throw new Error('useAppPreferences must be used inside AppPreferencesProvider');
  }
  return ctx;
}
