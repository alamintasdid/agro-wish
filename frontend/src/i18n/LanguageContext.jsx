import React, { createContext, useContext, useState, useEffect } from 'react';

export const translations = {
  bn: {
    appTitle: 'agroWish',
    appSubtitle: 'স্মার্ট কৃষি সিদ্ধান্ত গ্রহণ ও সমন্বিত খামার পরিকল্পনা',
    languageToggle: 'English',
    adminRole: 'সিস্টেম অ্যাডমিন',
    farmerRole: 'নিবন্ধিত কৃষক',
    logout: 'লগআউট',
    login: 'লগইন / নিবন্ধন',
    adminLogin: 'অ্যাডমিন পোর্টাল',
    badgeText: 'DAE / BARI / BRRI যাচাইকৃত কৃষি বুদ্ধিমত্তা',
    nav: {
      mixedCropping: 'মিশ্র চাষ',
      profile: 'খামার তথ্য',
      lands: 'জমি ব্যবস্থাপনা',
      resources: 'খামার সম্পদ',
      recommendations: 'সুপারিশ',
      profitAnalysis: 'মুনাফা বিশ্লেষণ',
      roadmap: 'চাষ রোডম্যাপ',
      history: 'ইতিহাস',
      chat: 'কৃষি সহায়ক AI',
      admin: 'অ্যাডমিন প্যানেল'
    },
    hero: {
      title: 'সঠিক ফসল ও মিশ্র চাষে বাড়ান আপনার খামারের মুনাফা',
      subtitle:
        'আপনার মাটির ধরন, মৌসুম, সেচ সুবিধা ও বাজেট অনুযায়ী বৈজ্ঞানিক মিশ্র চাষ (LER), খামার সম্পদ সমন্বয় এবং লাভ-ক্ষতির পূর্ণাঙ্গ হিসাব পান মুহূর্তেই।',
      getStarted: 'শুরু করুন / লগইন',
      viewMixed: 'মিশ্র চাষের মডেল দেখুন'
    }
  },
  en: {
    appTitle: 'agroWish',
    appSubtitle: 'Smart Agricultural Decision Support & Integrated Farm Planning',
    languageToggle: 'বাংলা',
    adminRole: 'System Admin',
    farmerRole: 'Registered Farmer',
    logout: 'Logout',
    login: 'Login / Register',
    adminLogin: 'Admin Portal',
    badgeText: 'DAE / BARI / BRRI Grounded Agro-Intelligence',
    nav: {
      mixedCropping: 'Mixed Cropping',
      profile: 'Farm Profile',
      lands: 'Land Manager',
      resources: 'Resources',
      recommendations: 'Recommendations',
      profitAnalysis: 'Profit Analysis',
      roadmap: 'Roadmap',
      history: 'History',
      chat: 'AI Assistant',
      admin: 'Admin Panel'
    },
    hero: {
      title: 'Maximize Farm Profit with Smart Mixed Cropping',
      subtitle:
        'Get science-backed intercropping combinations (LER), resource-integrated fertilizer savings, and itemized profit comparisons tailored to your soil, season, and budget.',
      getStarted: 'Get Started / Login',
      viewMixed: 'Explore Mixed Cropping'
    }
  }
};

const LanguageContext = createContext(null);

function resolveKey(obj, keyPath) {
  if (!obj || !keyPath) return undefined;
  return String(keyPath)
    .split('.')
    .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

/**
 * Provides bilingual ('bn' / 'en') state and translation lookup across the app.
 */
export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('agrowish_lang');
      return saved === 'en' || saved === 'bn' ? saved : 'bn';
    } catch {
      return 'bn';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('agrowish_lang', lang);
    } catch {
      // ignore storage errors in restricted environments
    }
  }, [lang]);

  const setLang = (nextLang) => {
    if (nextLang === 'bn' || nextLang === 'en') {
      setLangState(nextLang);
    }
  };

  const toggleLanguage = () => {
    setLangState((prev) => (prev === 'bn' ? 'en' : 'bn'));
  };

  const t = (key) => {
    const current = resolveKey(translations[lang], key);
    if (current !== undefined) return current;
    const fallback = resolveKey(translations.bn, key);
    return fallback !== undefined ? fallback : key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

/**
 * Hook to access current language, language switcher, and translator function.
 */
export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'bn',
      setLang: () => {},
      toggleLanguage: () => {},
      t: (key) => resolveKey(translations.bn, key) ?? key
    };
  }
  return ctx;
}
