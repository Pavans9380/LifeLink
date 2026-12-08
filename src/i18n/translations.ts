import React, { createContext, useContext, useState } from 'react';

export type LanguageCode = 'en' | 'kn' | 'hi';

type Dictionary = Record<string, string>;

const TRANSLATIONS: Record<LanguageCode, Dictionary> = {
  en: {
    brand: 'LifeLink',
    navFindBlood: 'Find Blood',
    navEmergencySos: 'Emergency SOS',
    navBloodBanks: 'Blood Banks',
    navCamps: 'Camps',
    navSignIn: 'Sign In',
    navDashboard: 'Dashboard',
    heroTitle: 'Donate Blood. Save Lives.',
    heroSubtitle:
      'Connect instantly with verified voluntary blood donors, clinical blood bank component inventory, and emergency hospital dispatch across your city.',
    ctaFindBlood: 'Find Blood',
    ctaBecomeDonor: 'Become a Donor',
    ctaEmergencySos: 'Emergency SOS',
    statDonors: 'Verified Donors',
    statBanks: 'Blood Banks',
    statUnits: 'Available Units',
    statRequests: 'Active SOS Requests',
    howItWorksTitle: 'Coordinated Emergency Response',
    availabilityTitle: 'Live Blood Group Availability',
    banksTitle: 'Nearby Participating Blood Banks',
    campsTitle: 'Upcoming Donation Camps',
    testimonialsTitle: 'Community Impact Stories',
    faqTitle: 'Frequently Asked Questions',
    searchTitle: 'Smart Blood Search & Compatibility',
    sosTitle: 'Emergency SOS Dispatch',
    inventoryTitle: 'Blood Bank Component Inventory',
    rareTitle: 'Rare Blood Group Network',
    analyticsTitle: 'Demand Insights & Analytics',
    assistantTitle: 'LifeLink Assistant',
    notificationsTitle: 'Notifications Center',
    profileTitle: 'Account & Donor Profile',
    aboutTitle: 'About LifeLink',
    contactTitle: 'Contact & Support',
    clinicalNotice:
      'Medical eligibility and transfusion cross-matching are always determined by qualified medical personnel.',
  },
  kn: {
    brand: 'LifeLink',
    navFindBlood: 'ರಕ್ತ ಹುಡುಕಿ',
    navEmergencySos: 'ತುರ್ತು SOS',
    navBloodBanks: 'ರಕ್ತ ನಿಧಿಗಳು',
    navCamps: 'ಶಿಬಿರಗಳು',
    navSignIn: 'ಸೈನ್ ಇನ್',
    navDashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    heroTitle: 'ರಕ್ತದಾನ ಮಾಡಿ. ಜೀವ ಉಳಿಸಿ.',
    heroSubtitle:
      'ಪರಿಶೀಲಿಸಿದ ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನಿಗಳು, ರಕ್ತ ನಿಧಿ ಘಟಕಗಳ ಲಭ್ಯತೆ ಮತ್ತು ತುರ್ತು ಆಸ್ಪತ್ರೆ ವಿನಂತಿಗಳೊಂದಿಗೆ ತಕ್ಷಣ ಸಂಪರ್ಕ ಸಾಧಿಸಿ.',
    ctaFindBlood: 'ರಕ್ತ ಹುಡುಕಿ',
    ctaBecomeDonor: 'ರಕ್ತದಾನಿಯಾಗಿ',
    ctaEmergencySos: 'ತುರ್ತು SOS ವಿನಂತಿ',
    statDonors: 'ಪರಿಶೀಲಿಸಿದ ದಾನಿಗಳು',
    statBanks: 'ರಕ್ತ ನಿಧಿ ಕೇಂದ್ರಗಳು',
    statUnits: 'ಲಭ್ಯವಿರುವ ಘಟಕಗಳು',
    statRequests: 'ಸಕ್ರಿಯ ತುರ್ತು ವಿನಂತಿಗಳು',
    howItWorksTitle: 'ತುರ್ತು ರಕ್ತ ಸಮನ್ವಯ ಪ್ರಕ್ರಿಯೆ',
    availabilityTitle: 'ರಕ್ತ ಗುಂಪುಗಳ ಪ್ರಸ್ತುತ ಲಭ್ಯತೆ',
    banksTitle: 'ಹತ್ತಿರದ ಭಾಗವಹಿಸುವ ರಕ್ತ ನಿಧಿಗಳು',
    campsTitle: 'ಮುಂಬರುವ ರಕ್ತದಾನ ಶಿಬಿರಗಳು',
    testimonialsTitle: 'ಸಮುದಾಯದ ಅನುಭವಗಳು',
    faqTitle: 'ಸಾಮಾನ್ಯ ಪ್ರಶ್ನೆಗಳು',
    searchTitle: 'ಸ್ಮಾರ್ಟ್ ರಕ್ತ ಹುಡುಕಾಟ',
    sosTitle: 'ತುರ್ತು SOS ವಿನಂತಿ',
    inventoryTitle: 'ರಕ್ತ ಘಟಕಗಳ ದಾಸ್ತಾನು',
    rareTitle: 'ಅಪರೂಪದ ರಕ್ತ ಗುಂಪು ಜಾಲ',
    analyticsTitle: 'ಬೇಡಿಕೆ ವಿಶ್ಲೇಷಣೆ',
    assistantTitle: 'LifeLink ಸಹಾಯಕ',
    notificationsTitle: 'ಅಧಿಸೂಚನೆ ಕೇಂದ್ರ',
    profileTitle: 'ಖಾತೆ ಮತ್ತು ದಾನಿ ವಿವರ',
    aboutTitle: 'LifeLink ಬಗ್ಗೆ',
    contactTitle: 'ಸಂಪರ್ಕಿಸಿ',
    clinicalNotice:
      'ದಾನಿಗಳ ವೈದ್ಯಕೀಯ ಅರ್ಹತೆ ಮತ್ತು ರಕ್ತ ಹೊಂದಾಣಿಕೆಯನ್ನು ಅರ್ಹ ವೈದ್ಯಕೀಯ ಸಿಬ್ಬಂದಿಯೇ ನಿರ್ಧರಿಸುತ್ತಾರೆ.',
  },
  hi: {
    brand: 'LifeLink',
    navFindBlood: 'रक्त खोजें',
    navEmergencySos: 'आपातकालीन SOS',
    navBloodBanks: 'ब्लड बैंक',
    navCamps: 'शिविर',
    navSignIn: 'साइन इन',
    navDashboard: 'डैशबोर्ड',
    heroTitle: 'रक्तदान करें। जीवन बचाएं।',
    heroSubtitle:
      'सत्यापित स्वैच्छिक रक्तदाताओं, ब्लड बैंक घटक इन्वेंटरी और आपातकालीन अस्पताल समन्वय से तुरंत जुड़ें।',
    ctaFindBlood: 'रक्त खोजें',
    ctaBecomeDonor: 'रक्तदाता बनें',
    ctaEmergencySos: 'आपातकालीन SOS',
    statDonors: 'सत्यापित रक्तदाता',
    statBanks: 'ब्लड बैंक',
    statUnits: 'उपलब्ध यूनिट्स',
    statRequests: 'सक्रिय SOS अनुरोध',
    howItWorksTitle: 'समन्वित आपातकालीन प्रतिक्रिया',
    availabilityTitle: 'लाइव रक्त समूह उपलब्धता',
    banksTitle: 'नजदीकी सहभागी ब्लड बैंक',
    campsTitle: 'आगामी रक्तदान शिविर',
    testimonialsTitle: 'समुदाय की कहानियां',
    faqTitle: 'अक्सर पूछे जाने वाले प्रश्न',
    searchTitle: 'स्मार्ट रक्त खोज और मिलान',
    sosTitle: 'आपातकालीन SOS अनुरोध',
    inventoryTitle: 'ब्लड बैंक घटक इन्वेंटरी',
    rareTitle: 'दुर्लभ रक्त समूह नेटवर्क',
    analyticsTitle: 'मांग विश्लेषण और पूर्वानुमान',
    assistantTitle: 'LifeLink सहायक',
    notificationsTitle: 'सूचना केंद्र',
    profileTitle: 'खाता और रक्तदाता प्रोफ़ाइल',
    aboutTitle: 'LifeLink के बारे में',
    contactTitle: 'संपर्क करें',
    clinicalNotice:
      'रक्तदाता की चिकित्सीय पात्रता और क्रॉस-मैचिंग हमेशा योग्य चिकित्सा कर्मियों द्वारा तय की जाती है।',
  },
};

interface I18nContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<LanguageCode>('en');
  const t = (key: string) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key;
  return React.createElement(I18nContext.Provider, { value: { lang, setLang, t } }, children);
};

export const useI18n = () => useContext(I18nContext);
