import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { translations, type TranslationDictionary } from '../translations/index.ts';

export interface LanguageOption {
  code: string;
  name: string;        // Exact display in the dropdown list
  nativeLabel: string; // Short native label for the button
  dir?: 'ltr' | 'rtl';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeLabel: 'English' },
  { code: 'hi', name: 'हिंदी (Hindi)', nativeLabel: 'हिंदी' },
  { code: 'te', name: 'తెలుగు (Telugu)', nativeLabel: 'తెలుగు' },
  { code: 'ta', name: 'தமிழ் (Tamil)', nativeLabel: 'தமிழ்' },
  { code: 'kn', name: 'ಕನ್ನಡ (Kannada)', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'ml', name: 'മലയാളം (Malayalam)', nativeLabel: 'മലയാളം' },
  { code: 'mr', name: 'मराठी (Marathi)', nativeLabel: 'मराठी' },
  { code: 'gu', name: 'ગુજરાતી (Gujarati)', nativeLabel: 'ગુજરાતી' },
  { code: 'bn', name: 'বাংলা (Bengali)', nativeLabel: 'বাংলা' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ (Punjabi)', nativeLabel: 'ਪੰਜਾਬੀ' },
  { code: 'or', name: 'ଓଡ଼ିଆ (Odia)', nativeLabel: 'ଓଡ଼ିଆ' },
  { code: 'ur', name: 'اردو (Urdu)', nativeLabel: 'اردو', dir: 'rtl' },
  { code: 'as', name: 'অসমীয়া (Assamese)', nativeLabel: 'অসমীয়া' }
];

export type TranslationKey = string;

interface LanguageContextType {
  language: string;
  setLanguage: (code: string) => void;
  currentLang: LanguageOption;
  languages: LanguageOption[];
  t: (key: TranslationKey | string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('portal_language');
      if (saved && SUPPORTED_LANGUAGES.some(l => l.code === saved)) {
        return saved;
      }
    } catch {}
    return 'en';
  });

  const setLanguage = (code: string) => {
    if (SUPPORTED_LANGUAGES.some(l => l.code === code)) {
      setLanguageState(code);
      try {
        localStorage.setItem('portal_language', code);
        window.dispatchEvent(new CustomEvent('portal_language_change', { detail: code }));
      } catch {}
    }
  };

  // Sync if changed in another tab or triggered via custom event
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'portal_language' && e.newValue && SUPPORTED_LANGUAGES.some(l => l.code === e.newValue)) {
        setLanguageState(e.newValue);
      }
    };
    const handleCustomChange = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail && SUPPORTED_LANGUAGES.some(l => l.code === customEvent.detail)) {
        setLanguageState(customEvent.detail);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('portal_language_change', handleCustomChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('portal_language_change', handleCustomChange);
    };
  }, []);

  const currentLang = useMemo(() => {
    return SUPPORTED_LANGUAGES.find(l => l.code === language) || SUPPORTED_LANGUAGES[0];
  }, [language]);

  // Update HTML document direction and lang attribute
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLang.code;
      document.documentElement.dir = currentLang.dir || 'ltr';
    }
  }, [currentLang]);

  const t = (key: TranslationKey, fallback?: string): string => {
    const langDict = translations[language];
    if (langDict && langDict[key]) {
      return langDict[key];
    }
    const englishDict = translations['en'];
    if (englishDict && englishDict[key]) {
      return englishDict[key];
    }
    return fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, currentLang, languages: SUPPORTED_LANGUAGES, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
