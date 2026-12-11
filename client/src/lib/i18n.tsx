import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ROLE_LABELS, type Role } from "@oviyam/shared";

export type Language = "en" | "ta";

const STORAGE_KEY = "oviyam_language";

const en = {
  "nav.photographers": "Photographers",
  "nav.locations": "Shoot locations",
  "nav.bookings": "My bookings",
  "nav.profile": "Profile",
  "nav.workspace": "My workspace",
  "nav.workWithUs": "Work with us",
  "nav.signIn": "Sign in",
  "nav.signOut": "Sign out",
  "nav.openWorkspace": "Open workspace",
  "nav.accountMenu": "Open account menu",
  "nav.language": "Language",
  "nav.notifications": "Notifications",
  "nav.primary": "Primary",
  "nav.compact": "Primary compact",
  "nav.portfolio": "Portfolio & profile",
  "nav.partner": "Partner profile",

  "footer.tagline":
    "Photography discovery, booking and album fulfilment for Salem and nearby districts. Verified studios, one calm place to track everything.",
  "footer.customers": "Customers",
  "footer.studios": "Studios",
  "footer.find": "Find a photographer",
  "footer.apply": "Apply to join",
  "footer.partners": "Print & delivery partners",
  "footer.studioSignIn": "Studio sign in",
  "footer.product": "Oviyam — Photography Marketplace & Album Ecosystem",
  "footer.pilot": "Salem, Tamil Nadu · Pilot",
  "place.salem": "Salem",

  "role.workspace": "workspace",

  "ws.overview": "Overview",
  "ws.requests": "Requests & shoots",
  "ws.albums": "Albums & handover",
  "ws.handover": "Photo handover",
  "ws.messages": "Admin desk",
  "ws.packages": "Packages",
  "ws.earnings": "Earnings & feedback",
  "ws.verification": "Verification",
  "ws.orders": "Orders & bookings",
  "ws.audit": "Audit log",
  "ws.designQueue": "Design queue",
  "ws.deliveries": "My deliveries",

  "landing.title1": "Book the shoot.",
  "landing.title2": "The album is",
  "landing.title3": "taken care of.",
  "landing.lede":
    "Verified photographers across Salem, and one calm place to follow the album — from the first proof to the final handover.",
  "landing.browse": "Browse photographers",
  "landing.explore": "Explore shoot locations",
  "landing.verified": "Verified studios",
  "landing.packages": "Album packages",
  "landing.scouted": "Scouted locations",
  "landing.findTitle": "Find your photographer",
  "landing.findBody":
    "Every studio here has been reviewed by Oviyam. Filter by the work you need and the budget you have in mind.",
  "landing.studio": "studio",
  "landing.studios": "studios",
  "landing.pilot": "Salem pilot",
  "landing.loading": "Loading studios",

  "notifications.markAll": "Mark all read",
  "notifications.close": "Close notifications",

  "login.title": "Sign in",
  "login.subtitle": "Use your Oviyam account, or pick a demo role to explore the full workflow.",
  "login.email": "Email",
  "login.password": "Password",
  "login.submit": "Sign in",
  "login.demo": "Demo accounts",
  "login.passwordNote": "Password Demo@123",
  "login.selectHint": "Selecting an account fills the form; press Sign in to continue.",
  "login.newHere": "New to Oviyam?",
  "login.create": "Create a customer account",
  "login.apply": "Apply as a photographer",
  "login.applyPartner": "Apply to print or deliver",
  "login.signingIn": "Signing in",
  "login.pilot": "Salem pilot · demo accounts below",
  "login.error": "Could not sign in",
  "login.panelTagline": "Book the shoot. Treasure the album.",
  "login.panelTitle": "One marketplace. Every workspace.",
  "login.panelBody":
    "Customers, photographers, administrators, album designers and delivery partners share one record of the work — from request to confirmed receipt.",
} as const;

export type MessageKey = keyof typeof en;

const ta: Record<MessageKey, string> = {
  "nav.photographers": "புகைப்படக் கலைஞர்கள்",
  "nav.locations": "படப்பிடிப்பு இடங்கள்",
  "nav.bookings": "எனது முன்பதிவுகள்",
  "nav.profile": "சுயவிவரம்",
  "nav.workspace": "எனது பணியிடம்",
  "nav.workWithUs": "எங்களுடன் இணையுங்கள்",
  "nav.signIn": "உள்நுழை",
  "nav.signOut": "வெளியேறு",
  "nav.openWorkspace": "பணியிடத்தைத் திற",
  "nav.accountMenu": "கணக்கு மெனுவைத் திற",
  "nav.language": "மொழி",
  "nav.notifications": "அறிவிப்புகள்",
  "nav.primary": "முதன்மை",
  "nav.compact": "முதன்மை சுருக்கம்",
  "nav.portfolio": "போர்ட்ஃபோலியோ மற்றும் சுயவிவரம்",
  "nav.partner": "கூட்டாளர் சுயவிவரம்",

  "footer.tagline":
    "சேலம் மற்றும் அருகிலுள்ள மாவட்டங்களுக்கான புகைப்படக் கண்டுபிடிப்பு, முன்பதிவு மற்றும் ஆல்பம் நிறைவேற்றம். சரிபார்க்கப்பட்ட ஸ்டுடியோக்கள், எல்லாவற்றையும் கண்காணிக்க ஒரே அமைதியான இடம்.",
  "footer.customers": "வாடிக்கையாளர்கள்",
  "footer.studios": "ஸ்டுடியோக்கள்",
  "footer.find": "புகைப்படக் கலைஞரைக் கண்டறியுங்கள்",
  "footer.apply": "இணைய விண்ணப்பிக்கவும்",
  "footer.partners": "அச்சு & விநியோகப் பங்காளர்கள்",
  "footer.studioSignIn": "ஸ்டுடியோ உள்நுழைவு",
  "footer.product": "ஓவியம் — புகைப்பட சந்தை & ஆல்பம் அமைப்பு",
  "footer.pilot": "சேலம், தமிழ்நாடு · பைலட்",
  "place.salem": "சேலம்",

  "role.workspace": "பணியிடம்",

  "ws.overview": "மேலோட்டம்",
  "ws.requests": "கோரிக்கைகள் & படப்பிடிப்புகள்",
  "ws.albums": "ஆல்பங்கள் & ஒப்படைப்பு",
  "ws.handover": "புகைப்பட ஒப்படைப்பு",
  "ws.messages": "நிர்வாக மேசை",
  "ws.packages": "தொகுப்புகள்",
  "ws.earnings": "வருவாய் & பின்னூட்டம்",
  "ws.verification": "சரிபார்ப்பு",
  "ws.orders": "ஆர்டர்கள் & முன்பதிவுகள்",
  "ws.audit": "தணிக்கைப் பதிவு",
  "ws.designQueue": "வடிவமைப்பு வரிசை",
  "ws.deliveries": "எனது விநியோகங்கள்",

  "landing.title1": "படப்பிடிப்பை முன்பதிவு செய்யுங்கள்.",
  "landing.title2": "ஆல்பம்",
  "landing.title3": "கவனிக்கப்படும்.",
  "landing.lede":
    "சேலம் முழுவதும் சரிபார்க்கப்பட்ட புகைப்படக் கலைஞர்கள்; முதல் ப்ரூஃபில் இருந்து இறுதி ஒப்படைப்பு வரை ஆல்பத்தை ஒரே இடத்தில் பின்தொடருங்கள்.",
  "landing.browse": "புகைப்படக் கலைஞர்களைப் பார்க்க",
  "landing.explore": "படப்பிடிப்பு இடங்களைப் பார்க்க",
  "landing.verified": "சரிபார்க்கப்பட்ட ஸ்டுடியோக்கள்",
  "landing.packages": "ஆல்பம் தொகுப்புகள்",
  "landing.scouted": "தேர்ந்தெடுத்த இடங்கள்",
  "landing.findTitle": "உங்கள் புகைப்படக் கலைஞரைக் கண்டறியுங்கள்",
  "landing.findBody":
    "இங்குள்ள ஒவ்வொரு ஸ்டுடியோவும் ஓவியத்தால் சரிபார்க்கப்பட்டது. உங்களுக்குத் தேவையான வேலை மற்றும் பட்ஜெட்டைத் தேர்ந்தெடுங்கள்.",
  "landing.studio": "ஸ்டுடியோ",
  "landing.studios": "ஸ்டுடியோக்கள்",
  "landing.pilot": "சேலம் பைலட்",
  "landing.loading": "ஸ்டுடியோக்கள் ஏற்றப்படுகின்றன",

  "notifications.markAll": "அனைத்தையும் படித்ததாகக் குறி",
  "notifications.close": "அறிவிப்புகளை மூடு",

  "login.title": "உள்நுழை",
  "login.subtitle":
    "உங்கள் ஓவியக் கணக்கைப் பயன்படுத்துங்கள் அல்லது முழு பணிப்பாய்வை ஆராய ஒரு டெமோ பங்கைத் தேர்ந்தெடுங்கள்.",
  "login.email": "மின்னஞ்சல்",
  "login.password": "கடவுச்சொல்",
  "login.submit": "உள்நுழை",
  "login.demo": "டெமோ கணக்குகள்",
  "login.passwordNote": "கடவுச்சொல் Demo@123",
  "login.selectHint":
    "ஒரு கணக்கைத் தேர்ந்தெடுத்தால் படிவம் நிரப்பப்படும்; தொடர உள்நுழை என்பதை அழுத்துங்கள்.",
  "login.newHere": "ஓவியத்தில் புதியவரா?",
  "login.create": "வாடிக்கையாளர் கணக்கை உருவாக்குங்கள்",
  "login.apply": "புகைப்படக் கலைஞராக விண்ணப்பிக்கவும்",
  "login.applyPartner": "அச்சு அல்லது விநியோகப் பங்காளராக விண்ணப்பிக்கவும்",
  "login.signingIn": "உள்நுழைகிறது",
  "login.pilot": "சேலம் பைலட் · கீழே டெமோ கணக்குகள்",
  "login.error": "உள்நுழைய முடியவில்லை",
  "login.panelTagline": "படப்பிடிப்பை முன்பதிவு செய்யுங்கள். ஆல்பத்தைப் பாதுகாக்கவும்.",
  "login.panelTitle": "ஒரு சந்தை. ஒவ்வொரு பணியிடமும்.",
  "login.panelBody":
    "வாடிக்கையாளர்கள், புகைப்படக் கலைஞர்கள், நிர்வாகிகள், ஆல்பம் வடிவமைப்பாளர்கள் மற்றும் விநியோகப் பங்காளர்கள் ஒரே பதிவைப் பகிர்கிறார்கள் — கோரிக்கையிலிருந்து ரசீது உறுதி வரை.",
};

const rolesTa: Record<Role, string> = {
  customer: "வாடிக்கையாளர்",
  photographer: "புகைப்படக் கலைஞர்",
  admin: "நிர்வாகி",
  designer: "ஆல்பம் வடிவமைப்பாளர்",
  delivery: "விநியோகப் பங்காளர்",
  printer: "ஆல்பம் அச்சகம்",
};

const statusTa: Record<string, string> = {
  requested: "கோரிக்கை அனுப்பப்பட்டது",
  accepted: "ஏற்கப்பட்டது",
  scheduled: "படப்பிடிப்பு திட்டமிடப்பட்டது",
  shoot_completed: "படப்பிடிப்பு முடிந்தது",
  declined: "நிராகரிக்கப்பட்டது",
  cancelled: "ரத்து செய்யப்பட்டது",
  collecting: "புகைப்படங்கள் தேர்ந்தெடுக்கப்பட்டன",
  design_assigned: "வடிவமைப்பாளர் ஒதுக்கப்பட்டார்",
  proof_ready: "ப்ரூஃப் தயார்",
  revision: "திருத்தத்தில்",
  approved: "ப்ரூஃப் அங்கீகரிக்கப்பட்டது",
  printing: "அச்சிடப்படுகிறது",
  quality_check: "தரச் சோதனை",
  shipping: "விநியோகத்திற்கு அனுப்பப்பட்டது",
  delivered: "வழங்கப்பட்டது",
  receipt_confirmed: "ரசீது உறுதி",
  designing: "வடிவமைக்கப்படுகிறது",
  design_ready: "வடிவமைப்பு தயார்",
  approved_for_printing: "அச்சுக்கு அனுமதிக்கப்பட்டது",
  print_received: "அச்சு பெறப்பட்டது",
  final_output: "இறுதி வெளியீடு தயார்",
  verified: "சரிபார்க்கப்பட்டது",
  pending: "நிலுவையில்",
  rejected: "நிராகரிக்கப்பட்டது",
  published: "வெளியிடப்பட்டது",
  sent: "அனுப்பப்பட்டது",
  failed: "தோல்வி",
};

export function localizedStatus(status: string, language: Language): string | null {
  return language === "ta" ? (statusTa[status] ?? null) : null;
}

export function localizedRole(role: Role, language: Language): string {
  return language === "ta" ? rolesTa[role] : ROLE_LABELS[role];
}

interface I18nValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: MessageKey) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

function initialLanguage(): Language {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === "en" || stored === "ta") return stored;
  return window.navigator.language?.toLowerCase().startsWith("ta") ? "ta" : "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(initialLanguage);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<I18nValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => (language === "ta" ? ta[key] : en[key]),
    }),
    [language],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside LanguageProvider");
  return context;
}
