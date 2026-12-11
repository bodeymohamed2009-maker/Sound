import { LanguageOption, VoicePreset } from '../types/interpreter';

export const RTL_LANGUAGE_CODES = new Set([
  'ar',
  'he',
  'fa',
  'ur',
  'ps',
  'ku',
  'sd',
  'yi',
]);

export function getTextDirection(languageCode: string): 'rtl' | 'ltr' {
  const base = languageCode.toLowerCase().split('-')[0];
  return RTL_LANGUAGE_CODES.has(base) ? 'rtl' : 'ltr';
}

export const ALL_LANGUAGES: LanguageOption[] = [
  { code: 'ar', speechTag: 'ar-SA', nameAr: 'العربية', nameEn: 'Arabic', dir: 'rtl' },
  { code: 'en', speechTag: 'en-US', nameAr: 'الإنجليزية', nameEn: 'English', dir: 'ltr' },
  { code: 'fr', speechTag: 'fr-FR', nameAr: 'الفرنسية', nameEn: 'French', dir: 'ltr' },
  { code: 'es', speechTag: 'es-ES', nameAr: 'الإسبانية', nameEn: 'Spanish', dir: 'ltr' },
  { code: 'de', speechTag: 'de-DE', nameAr: 'الألمانية', nameEn: 'German', dir: 'ltr' },
  { code: 'tr', speechTag: 'tr-TR', nameAr: 'التركية', nameEn: 'Turkish', dir: 'ltr' },
  { code: 'it', speechTag: 'it-IT', nameAr: 'الإيطالية', nameEn: 'Italian', dir: 'ltr' },
  { code: 'ru', speechTag: 'ru-RU', nameAr: 'الروسية', nameEn: 'Russian', dir: 'ltr' },
  { code: 'ja', speechTag: 'ja-JP', nameAr: 'اليابانية', nameEn: 'Japanese', dir: 'ltr' },
  { code: 'zh', speechTag: 'zh-CN', nameAr: 'الصينية', nameEn: 'Chinese', dir: 'ltr' },
  { code: 'ko', speechTag: 'ko-KR', nameAr: 'الكورية', nameEn: 'Korean', dir: 'ltr' },
  { code: 'pt', speechTag: 'pt-BR', nameAr: 'البرتغالية', nameEn: 'Portuguese', dir: 'ltr' },
  { code: 'hi', speechTag: 'hi-IN', nameAr: 'الهندية', nameEn: 'Hindi', dir: 'ltr' },
  { code: 'ur', speechTag: 'ur-PK', nameAr: 'الأردية', nameEn: 'Urdu', dir: 'rtl' },
  { code: 'fa', speechTag: 'fa-IR', nameAr: 'الفارسية', nameEn: 'Persian', dir: 'rtl' },
  { code: 'nl', speechTag: 'nl-NL', nameAr: 'الهولندية', nameEn: 'Dutch', dir: 'ltr' },
  { code: 'pl', speechTag: 'pl-PL', nameAr: 'البولندية', nameEn: 'Polish', dir: 'ltr' },
  { code: 'uk', speechTag: 'uk-UA', nameAr: 'الأوكرانية', nameEn: 'Ukrainian', dir: 'ltr' },
  { code: 'sv', speechTag: 'sv-SE', nameAr: 'السويدية', nameEn: 'Swedish', dir: 'ltr' },
  { code: 'da', speechTag: 'da-DK', nameAr: 'الدنماركية', nameEn: 'Danish', dir: 'ltr' },
  { code: 'no', speechTag: 'nb-NO', nameAr: 'النرويجية', nameEn: 'Norwegian', dir: 'ltr' },
  { code: 'fi', speechTag: 'fi-FI', nameAr: 'الفنلندية', nameEn: 'Finnish', dir: 'ltr' },
  { code: 'el', speechTag: 'el-GR', nameAr: 'اليونانية', nameEn: 'Greek', dir: 'ltr' },
  { code: 'id', speechTag: 'id-ID', nameAr: 'الإندونيسية', nameEn: 'Indonesian', dir: 'ltr' },
  { code: 'ms', speechTag: 'ms-MY', nameAr: 'الماليزية', nameEn: 'Malay', dir: 'ltr' },
  { code: 'bn', speechTag: 'bn-BD', nameAr: 'البنغالية', nameEn: 'Bengali', dir: 'ltr' },
  { code: 'th', speechTag: 'th-TH', nameAr: 'التايلاندية', nameEn: 'Thai', dir: 'ltr' },
  { code: 'vi', speechTag: 'vi-VN', nameAr: 'الفيتنامية', nameEn: 'Vietnamese', dir: 'ltr' },
  { code: 'ro', speechTag: 'ro-RO', nameAr: 'الرومانية', nameEn: 'Romanian', dir: 'ltr' },
  { code: 'cs', speechTag: 'cs-CZ', nameAr: 'التشيكية', nameEn: 'Czech', dir: 'ltr' },
  { code: 'hu', speechTag: 'hu-HU', nameAr: 'المجرية', nameEn: 'Hungarian', dir: 'ltr' },
  { code: 'sw', speechTag: 'sw-KE', nameAr: 'السواحيلية', nameEn: 'Swahili', dir: 'ltr' },
  { code: 'tl', speechTag: 'fil-PH', nameAr: 'الفلبينية', nameEn: 'Filipino', dir: 'ltr' },
  { code: 'he', speechTag: 'he-IL', nameAr: 'العبرية', nameEn: 'Hebrew', dir: 'rtl' },
];

export const HOST_LANGUAGES: LanguageOption[] = ALL_LANGUAGES;
export const GUEST_LANGUAGES: LanguageOption[] = [
  ...ALL_LANGUAGES.filter((l) => l.code === 'en'),
  ...ALL_LANGUAGES.filter((l) => l.code !== 'en'),
];

export function findLanguageByCode(code: string): LanguageOption | undefined {
  const base = code.toLowerCase().split('-')[0];
  return ALL_LANGUAGES.find((l) => l.code === base);
}

export const VOICE_PRESETS: Array<{ id: VoicePreset; labelAr: string }> = [
  { id: 'Kore', labelAr: 'كوري — نبرة واضحة ومحايدة' },
  { id: 'Zephyr', labelAr: 'زيفير — نبرة هادئة ودافئة' },
  { id: 'Puck', labelAr: 'باك — نبرة حيوية وسريعة' },
  { id: 'Charon', labelAr: 'شارون — نبرة عميقة ورصينة' },
  { id: 'Fenrir', labelAr: 'فنرير — نبرة قوية وواثقة' },
];

export const SAMPLE_CONVERSATION_PROMPTS = {
  host: [
    'مرحباً، سعيد جداً بلقائك اليوم. كيف يمكنني مساعدتك؟',
    'أين يقع أقرب فندق أو محطة قطار من هنا؟',
    'كم السعر من فضلك؟',
  ],
  guest: [
    {
      label: 'إنجليزية',
      text: 'Nice to meet you! Could you tell me where the conference hall is?',
    },
    {
      label: 'فرنسية',
      text: 'Bonjour, je voudrais réserver une table pour deux personnes ce soir.',
    },
    {
      label: 'إسبانية',
      text: 'Hola, ¿a qué hora comienza la reunión de mañana?',
    },
    {
      label: 'تركية',
      text: 'Merhaba, İstanbul’a hoş geldiniz. Kahve içmek ister misiniz?',
    },
    {
      label: 'ألمانية',
      text: 'Guten Tag, wie komme ich zum Bahnhof?',
    },
    {
      label: 'إيطالية',
      text: 'Ciao, quanto costa questo biglietto per favore?',
    },
  ],
};
