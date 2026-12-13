import {
  Anek_Bangla, Anek_Devanagari, Anek_Gujarati, Anek_Gurmukhi, Anek_Kannada, Anek_Latin,
  Anek_Malayalam, Anek_Odia, Anek_Tamil, Anek_Telugu, Noto_Nastaliq_Urdu, Tinos,
} from 'next/font/google';

// Anek is one design drawn across Indian scripts, so every language looks equally
// at home. Only the scripts a page uses are downloaded.
const latin = Anek_Latin({ subsets: ['latin', 'latin-ext'], variable: '--f-latin', display: 'swap' });
const devanagari = Anek_Devanagari({ subsets: ['devanagari'], variable: '--f-deva', preload: false });
const bangla = Anek_Bangla({ subsets: ['bengali'], variable: '--f-beng', preload: false });
const telugu = Anek_Telugu({ subsets: ['telugu'], variable: '--f-telu', preload: false });
const tamil = Anek_Tamil({ subsets: ['tamil'], variable: '--f-taml', preload: false });
const gujarati = Anek_Gujarati({ subsets: ['gujarati'], variable: '--f-gujr', preload: false });
const kannada = Anek_Kannada({ subsets: ['kannada'], variable: '--f-knda', preload: false });
const odia = Anek_Odia({ subsets: ['oriya'], variable: '--f-orya', preload: false });
const malayalam = Anek_Malayalam({ subsets: ['malayalam'], variable: '--f-mlym', preload: false });
const gurmukhi = Anek_Gurmukhi({ subsets: ['gurmukhi'], variable: '--f-guru', preload: false });
const urdu = Noto_Nastaliq_Urdu({ subsets: ['arabic'], variable: '--f-arab', preload: false });
// The typed page of a legal document.
const typed = Tinos({ subsets: ['latin'], weight: ['400', '700'], variable: '--f-typed', display: 'swap' });

export const fontVariables = [
  latin, devanagari, bangla, telugu, tamil, gujarati, kannada, odia, malayalam, gurmukhi, urdu, typed,
].map((font) => font.variable).join(' ');
