"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type SupportedLocale = "en" | "hi" | "gu";

const STORAGE_KEY = "job_setu_locale";
const LOCALE_CHANGE_EVENT = "jobsetu:locale";

const DICTIONARY: Record<SupportedLocale, Record<string, string>> = {
  en: {
    "topbar.tagline": "A Government IT Jobs Discovery Platform",
    "topbar.accessibility": "Accessibility",
    "nav.home": "Home",
    "nav.jobs": "Jobs",
    "nav.latestJobs": "Latest Jobs",
    "nav.categories": "Categories",
    "nav.getStarted": "Get Started",
    "nav.dashboard": "Dashboard",
    "hero.verified": "Verified official links",
    "hero.daily": "Daily updates",
    "hero.free": "Free forever",
    "hero.headlineStart": "Discover",
    "hero.headlineMid": "Government IT Jobs",
    "hero.headlineEnd": "Across India",
    "jobs.searchPlaceholder": "Search jobs",
    "jobs.allStates": "All states",
    "home.closingSoon": "Closing soon",
    "home.featured": "Featured jobs",
    "home.byState": "Browse jobs by state",
    "jobs.allOrgTypes": "All organisation types",
    "jobs.allOrganisations": "All organisations",
    "jobs.allQualifications": "All qualifications",
    "jobs.allRoles": "All job roles",
    "jobs.loading": "Loading jobs...",
    "jobs.eligibleOnly": "Only show jobs eligible for my profile",
    "cookies.title": "Cookies & Privacy (DPDP Compliant)",
    "cookies.body":
      "Job Setu uses essential session cookies for passwordless authentication and optional analytics/ad cookies.",
    "cookies.accept": "Accept All",
    "cookies.essential": "Essential Only",
  },
  hi: {
    "topbar.tagline": "सरकारी आईटी नौकरी खोज पोर्टल",
    "topbar.accessibility": "सुगम्यता",
    "nav.home": "होम",
    "nav.jobs": "नौकरियाँ",
    "nav.latestJobs": "नवीनतम भर्तियाँ",
    "nav.categories": "श्रेणियाँ",
    "nav.getStarted": "शुरू करें",
    "nav.dashboard": "डैशबोर्ड",
    "hero.verified": "सत्यापित आधिकारिक स्रोत",
    "hero.daily": "दैनिक अपडेट",
    "hero.free": "निःशुल्क मंच",
    "hero.headlineStart": "खोजें",
    "hero.headlineMid": "सरकारी आईटी नौकरियाँ",
    "hero.headlineEnd": "पूरे भारत में",
    "jobs.searchPlaceholder": "नौकरी खोजें",
    "jobs.allStates": "सभी राज्य",
    "home.closingSoon": "जल्द बंद होने वाली भर्तियाँ",
    "home.featured": "चुनिंदा भर्तियाँ",
    "home.byState": "राज्य के अनुसार नौकरियाँ",
    "jobs.allOrgTypes": "सभी संगठन प्रकार",
    "jobs.allOrganisations": "सभी संगठन",
    "jobs.allQualifications": "सभी योग्यताएँ",
    "jobs.allRoles": "सभी आईटी पद",
    "jobs.loading": "भर्तियाँ लोड हो रही हैं...",
    "jobs.eligibleOnly": "केवल मेरी प्रोफ़ाइल के योग्य भर्तियाँ दिखाएँ",
    "cookies.title": "कुकीज़ और गोपनीयता (DPDP अनुपालित)",
    "cookies.body":
      "Job Setu सुरक्षित लॉगिन के लिए आवश्यक कुकीज़ और वैकल्पिक एनालिटिक्स/विज्ञापन कुकीज़ का उपयोग करता है।",
    "cookies.accept": "सभी स्वीकार करें",
    "cookies.essential": "केवल आवश्यक",
  },
  gu: {
    "topbar.tagline": "સરકારી આઈટી નોકરી શોધ પ્લેટફોર્મ",
    "topbar.accessibility": "સુલભતા",
    "nav.home": "હોમ",
    "nav.jobs": "નોકરીઓ",
    "nav.latestJobs": "તાજેતરની ભરતી",
    "nav.categories": "શ્રેણીઓ",
    "nav.getStarted": "શરૂ કરો",
    "nav.dashboard": "ડેશબોર્ડ",
    "hero.verified": "ચકાસાયેલ અધિકૃત સ્ત્રોત",
    "hero.daily": "દૈનિક અપડેટ્સ",
    "hero.free": "મફત પ્લેટફોર્મ",
    "hero.headlineStart": "શોધો",
    "hero.headlineMid": "સરકારી IT નોકરીઓ",
    "hero.headlineEnd": "સમગ્ર ભારતમાં",
    "jobs.searchPlaceholder": "નોકરી શોધો",
    "jobs.allStates": "બધા રાજ્યો",
    "home.closingSoon": "જલ્દી બંધ થતી ભરતીઓ",
    "home.featured": "ખાસ ભરતીઓ",
    "home.byState": "રાજ્ય પ્રમાણે નોકરીઓ",
    "jobs.allOrgTypes": "બધા સંસ્થા પ્રકાર",
    "jobs.allOrganisations": "બધી સંસ્થાઓ",
    "jobs.allQualifications": "બધી લાયકાત",
    "jobs.allRoles": "બધા IT હોદ્દા",
    "jobs.loading": "નોકરીઓ લોડ થઈ રહી છે...",
    "jobs.eligibleOnly": "મારી પ્રોફાઇલ મુજબ યોગ્ય નોકરીઓ જ બતાવો",
    "cookies.title": "કૂકીઝ અને ગોપનીયતા (DPDP સુસંગત)",
    "cookies.body":
      "Job Setu સુરક્ષિત લોગિન માટે જરૂરી કૂકીઝ અને વૈકલ્પિક એનાલિટિક્સ/જાહેરાત કૂકીઝનો ઉપયોગ કરે છે.",
    "cookies.accept": "બધું સ્વીકારો",
    "cookies.essential": "ફક્ત જરૂરી",
  },
};

function subscribeLocale(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(LOCALE_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(LOCALE_CHANGE_EVENT, onStoreChange);
  };
}

function getClientLocale(): SupportedLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "hi" || saved === "gu") {
      return saved;
    }
  } catch {
    // Ignore storage access failures.
  }
  return "en";
}

function getServerLocale(): SupportedLocale {
  return "en";
}

interface LanguageContextValue {
  locale: SupportedLocale;
  setLocale: (next: SupportedLocale) => void;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: "en",
  setLocale: () => {},
  t: (key, fallback) => DICTIONARY.en[key] ?? fallback ?? key,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getClientLocale,
    getServerLocale,
  );

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: SupportedLocale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
    } catch {
      // Ignore storage access failures.
    }
  }, []);

  const t = useCallback(
    (key: string, fallback?: string) =>
      DICTIONARY[locale][key] ?? DICTIONARY.en[key] ?? fallback ?? key,
    [locale],
  );

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
