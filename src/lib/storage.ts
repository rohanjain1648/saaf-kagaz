/** The one document a reader may choose to keep, on this device only. */
import type { LangCode } from './languages';
import type { Report } from './report';
import type { Doc } from './types';

const KEY = 'saaf-kagaz:document';

export type Kept = {
  version: 1;
  doc: Doc;
  /** The report in every language it has been read in. */
  reports: Partial<Record<LangCode, Report>>;
  base: LangCode;
  ticked: number[];
};

export function keep(value: Omit<Kept, 'version'>): boolean {
  // Page pictures are left out: they are large, and their addresses die with the tab.
  const pages = value.doc.pages.map(({ number, source, hardToRead }) => ({ number, source, hardToRead }));
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...value, version: 1, doc: { ...value.doc, pages } } satisfies Kept));
    return true;
  } catch {
    return false;
  }
}

export function kept(): Kept | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
    return value?.version === 1 && value.reports[value.base] ? value : null;
  } catch {
    return null;
  }
}

export const forget = () => localStorage.removeItem(KEY);
