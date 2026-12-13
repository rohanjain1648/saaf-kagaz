'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isRtl, LANG_CODES, type LangCode } from '@/lib/languages';
import { en, type UiKey } from './en';

type Strings = Partial<Record<string, string>>;

const load: Record<Exclude<LangCode, 'en'>, () => Promise<{ default: Strings }>> = {
  hi: () => import('./hi.json'),
  bn: () => import('./bn.json'),
  mr: () => import('./mr.json'),
  te: () => import('./te.json'),
  ta: () => import('./ta.json'),
  gu: () => import('./gu.json'),
  ur: () => import('./ur.json'),
  kn: () => import('./kn.json'),
  or: () => import('./or.json'),
  ml: () => import('./ml.json'),
  pa: () => import('./pa.json'),
};

export type T = (key: UiKey | `norm.${string}`, values?: Record<string, string | number>) => string;

const Context = createContext<{ lang: LangCode; setLang: (lang: LangCode) => void; t: T } | null>(null);

const STORAGE_KEY = 'saaf-kagaz:language';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<{ lang: LangCode; strings: Strings }>({ lang: 'en', strings: en });

  const setLang = useCallback(async (lang: LangCode) => {
    const strings = lang === 'en' ? en : (await load[lang]()).default;
    setCurrent({ lang, strings });
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
    localStorage.setItem(STORAGE_KEY, lang);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) ?? navigator.language.slice(0, 2);
    if (saved !== 'en' && (LANG_CODES as string[]).includes(saved)) void setLang(saved as LangCode);
  }, [setLang]);

  const t = useCallback<T>(
    (key, values) =>
      (current.strings[key] ?? (en as Strings)[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(values?.[name] ?? '')),
    [current],
  );
  const value = useMemo(() => ({ lang: current.lang, setLang, t }), [current.lang, setLang, t]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n() {
  const value = useContext(Context);
  if (!value) throw new Error('useI18n needs I18nProvider');
  return value;
}
