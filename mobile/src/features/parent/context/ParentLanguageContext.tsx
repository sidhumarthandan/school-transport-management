import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { PARENT_DEFAULTS } from '../constants/parentConstants';
import { PARENT_TRANSLATIONS, ParentTranslationKey } from '../localization/translations';
import { ParentLanguage } from '../types/parent.types';

interface ParentLanguageContextValue {
  language: ParentLanguage;
  setLanguage: (lang: ParentLanguage) => void;
  t: (key: ParentTranslationKey) => string;
}

const ParentLanguageContext = createContext<ParentLanguageContextValue | undefined>(
  undefined
);

export function ParentLanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<ParentLanguage>(PARENT_DEFAULTS.LANGUAGE);

  const t = useCallback(
    (key: ParentTranslationKey) =>
      PARENT_TRANSLATIONS[language][key] || PARENT_TRANSLATIONS.en[key],
    [language]
  );

  const value = useMemo<ParentLanguageContextValue>(
    () => ({ language, setLanguage, t }),
    [language, t]
  );

  return (
    <ParentLanguageContext.Provider value={value}>
      {children}
    </ParentLanguageContext.Provider>
  );
}

export function useParentTranslation(): ParentLanguageContextValue {
  const ctx = useContext(ParentLanguageContext);
  if (!ctx) {
    throw new Error('useParentTranslation must be used inside ParentLanguageProvider');
  }
  return ctx;
}
