import React, { createContext, useContext, useState } from 'react';
import type { Language } from '../types';

const TRANSLATIONS: Record<Language, Record<string, string>> = {
  en: {
    brand: 'LifeLink',
    navSearch: 'Find Blood',
    navSos: 'Emergency SOS',
    navCamps: 'Camps & Rare',
    navAnalytics: 'Analytics',
    navPortal: 'Dashboard',
    triggerSos: 'Trigger Emergency SOS',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    resetDemo: 'Reset Demo Data',
    offlineHelper: 'Compatibility & Eligibility',
    heroTitle: 'Verified blood availability and emergency donor coordination.',
    heroSubtitle:
      'Connect patients, voluntary donors, and hospital blood banks in seconds with ABO/Rh compatibility matching, privacy-protected SOS alerts, and local inventory tracking.',
    findDonorsCta: 'Search Compatible Blood',
    liveUnitsLabel: 'Verified Units Available',
    activeDonorsLabel: 'Available Donors',
    hospitalsLabel: 'Verified Blood Banks',
    openSosLabel: 'Active SOS Alerts',
    compatTitle: 'Interactive ABO & Rh Compatibility Matrix',
    compatSubtitle: 'Select a recipient blood group to highlight safe donor blood types.',
    donorRole: 'Donor',
    patientRole: 'Patient / Requester',
    hospitalRole: 'Hospital / Blood Bank',
    adminRole: 'System Admin',
    privacyNote: 'Donor phone numbers and street addresses stay masked until SOS acceptance.',
  },
  kn: {
    brand: 'LifeLink',
    navSearch: 'ರಕ್ತ ಹುಡುಕಿ',
    navSos: 'ತುರ್ತು SOS',
    navCamps: 'ಶಿಬಿರ ಮತ್ತು ಅಪರೂಪದ ಗುಂಪು',
    navAnalytics: 'ವಿಶ್ಲೇಷಣೆ',
    navPortal: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    triggerSos: 'ತುರ್ತು SOS ಕಳುಹಿಸಿ',
    signIn: 'ಲಾಗಿನ್',
    signOut: 'ಲಾಗ್ ಔಟ್',
    resetDemo: 'ಡೆಮೋ ಡೇಟಾ ಮರುಹೊಂದಿಸಿ',
    offlineHelper: 'ಅರ್ಹತೆ ಮತ್ತು ಹೊಂದಾಣಿಕೆ',
    heroTitle: 'ಪರಿಶೀಲಿಸಿದ ರಕ್ತ ಲಭ್ಯತೆ ಮತ್ತು ತುರ್ತು ದಾನಿಗಳ ಸಮನ್ವಯ.',
    heroSubtitle:
      'ABO/Rh ಹೊಂದಾಣಿಕೆ ಹುಡುಕಾಟ, ಗೌಪ್ಯತೆ-ರಕ್ಷಿತ SOS ಎಚ್ಚರಿಕೆಗಳು ಮತ್ತು ಆಸ್ಪತ್ರೆ ರಕ್ತ ನಿಧಿ ನಿರ್ವಹಣೆಯೊಂದಿಗೆ ರೋಗಿಗಳು ಮತ್ತು ದಾನಿಗಳನ್ನು ತಕ್ಷಣ ಸಂಪರ್ಕಿಸಿ.',
    findDonorsCta: 'ರಕ್ತದ ದಾನಿಗಳನ್ನು ಹುಡುಕಿ',
    liveUnitsLabel: 'ಲಭ್ಯವಿರುವ ರಕ್ತದ ಘಟಕಗಳು',
    activeDonorsLabel: 'ಲಭ್ಯವಿರುವ ದಾನಿಗಳು',
    hospitalsLabel: 'ಪರಿಶೀಲಿಸಿದ ರಕ್ತ ನಿಧಿಗಳು',
    openSosLabel: 'ಸಕ್ರಿಯ SOS ವಿನಂತಿಗಳು',
    compatTitle: 'ABO ಮತ್ತು Rh ರಕ್ತದ ಹೊಂದಾಣಿಕೆ',
    compatSubtitle: 'ಸುರಕ್ಷಿತ ದಾನಿ ಗುಂಪುಗಳನ್ನು ನೋಡಲು ರೋಗಿಯ ರಕ್ತದ ಗುಂಪನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    donorRole: 'ರಕ್ತದಾನಿ',
    patientRole: 'ರೋಗಿ / ವಿನಂತಿದಾರ',
    hospitalRole: 'ಆಸ್ಪತ್ರೆ / ರಕ್ತ ನಿಧಿ',
    adminRole: 'ಸಿಸ್ಟಮ್ ನಿರ್ವಾಹಕ',
    privacyNote: 'ದಾನಿಯು SOS ಒಪ್ಪಿಕೊಳ್ಳುವವರೆಗೆ ಫೋನ್ ಸಂಖ್ಯೆ ಮತ್ತು ವಿಳಾಸ ಗೌಪ್ಯವಾಗಿರುತ್ತದೆ.',
  },
  hi: {
    brand: 'LifeLink',
    navSearch: 'रक्त खोजें',
    navSos: 'आपातकालीन SOS',
    navCamps: 'कैंप और दुर्लभ नेटवर्क',
    navAnalytics: 'विश्लेषण',
    navPortal: 'डैशबोर्ड',
    triggerSos: 'आपातकालीन SOS भेजें',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    resetDemo: 'डेमो डेटा रीसेट करें',
    offlineHelper: 'पात्रता और मिलान',
    heroTitle: 'सत्यापित रक्त उपलब्धता और आपातकालीन दाता समन्वय।',
    heroSubtitle:
      'ABO/Rh मिलान खोज, गोपनीयता-सुरक्षित SOS अलर्ट और अस्पताल ब्लड बैंक इन्वेंटरी के साथ रोगियों और स्वैच्छिक रक्तदाताओं को तुरंत जोड़ें।',
    findDonorsCta: 'संगत रक्त खोजें',
    liveUnitsLabel: 'उपलब्ध रक्त इकाइयाँ',
    activeDonorsLabel: 'उपलब्ध रक्तदाता',
    hospitalsLabel: 'सत्यापित ब्लड बैंक',
    openSosLabel: 'सक्रिय SOS अनुरोध',
    compatTitle: 'ABO और Rh रक्त संगतता चार्ट',
    compatSubtitle: 'सुरक्षित दाता प्रकार देखने के लिए प्राप्तकर्ता रक्त समूह चुनें।',
    donorRole: 'रक्तदाता',
    patientRole: 'रोगी / अनुरोधकर्ता',
    hospitalRole: 'अस्पताल / ब्लड बैंक',
    adminRole: 'सिस्टम एडमिन',
    privacyNote: 'SOS स्वीकार करने तक रक्तदाता का फोन नंबर और पता सुरक्षित रूप से छिपा रहता है।',
  },
};

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => TRANSLATIONS.en[key] ?? key,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>('en');

  const t = (key: string): string => {
    return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
