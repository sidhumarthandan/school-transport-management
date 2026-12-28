import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { getParentColors, ParentColors } from '../theme/parentTheme';
import { ParentThemeMode } from '../types/parent.types';

const THEME_STORAGE_KEY = 'school_transport_parent_theme';

interface ParentThemeContextValue {
  themeMode: ParentThemeMode;
  colors: ParentColors;
  setThemeMode: (mode: ParentThemeMode) => void;
}

const ParentThemeContext = createContext<ParentThemeContextValue | undefined>(undefined);

export function ParentThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ParentThemeMode>(
    systemScheme === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (active && (saved === 'light' || saved === 'dark')) {
          setThemeModeState(saved);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const setThemeMode = useCallback((mode: ParentThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  }, []);

  const colors = useMemo(() => getParentColors(themeMode), [themeMode]);

  const value = useMemo<ParentThemeContextValue>(
    () => ({ themeMode, colors, setThemeMode }),
    [themeMode, colors, setThemeMode]
  );

  return (
    <ParentThemeContext.Provider value={value}>
      {children}
    </ParentThemeContext.Provider>
  );
}

export function useParentTheme(): ParentThemeContextValue {
  const ctx = useContext(ParentThemeContext);
  if (!ctx) {
    throw new Error('useParentTheme must be used inside ParentThemeProvider');
  }
  return ctx;
}
