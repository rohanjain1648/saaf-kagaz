export const LANGUAGES = [
  { code: 'en', name: 'English', english: 'English', speech: 'en-IN' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', speech: 'hi-IN' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali', speech: 'bn-IN' },
  { code: 'mr', name: 'मराठी', english: 'Marathi', speech: 'mr-IN' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu', speech: 'te-IN' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil', speech: 'ta-IN' },
  { code: 'gu', name: 'ગુજરાતી', english: 'Gujarati', speech: 'gu-IN' },
  { code: 'ur', name: 'اردو', english: 'Urdu', speech: 'ur-IN', rtl: true },
  { code: 'kn', name: 'ಕನ್ನಡ', english: 'Kannada', speech: 'kn-IN' },
  { code: 'or', name: 'ଓଡ଼ିଆ', english: 'Odia', speech: 'or-IN' },
  { code: 'ml', name: 'മലയാളം', english: 'Malayalam', speech: 'ml-IN' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', english: 'Punjabi', speech: 'pa-IN' },
] as const satisfies readonly { code: string; name: string; english: string; speech: string; rtl?: boolean }[];

export type LangCode = (typeof LANGUAGES)[number]['code'];
export const LANG_CODES = LANGUAGES.map((l) => l.code) as [LangCode, ...LangCode[]];

export const language = (code: LangCode) => LANGUAGES.find((l) => l.code === code)!;
export const isRtl = (code: LangCode) => code === 'ur';
