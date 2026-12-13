/**
 * Checks AI output against the document without using AI.
 *
 * The model cites line numbers. This file decides whether those citations hold:
 * do the lines exist, and do they contain the numbers the statement uses?
 */
import { findAmounts, findDates, findNumbers, toAsciiDigits } from './numbers';
import type { Check, Checked, DocLine } from './types';

/** A clause wraps over several lines, so look just around a citation too. */
const REACH = 1;
/** How far away a neighbouring clause may be and still lend a small number. */
const NEARBY = 4;

/** "7. Lock-in" is a heading, not the number seven. */
const CLAUSE_NUMBER = /^\s*\(?\d{1,2}(?:\.\d{1,2})*[.)]\s+(?=\p{L})/u;
/** "one-sided", "one of": rarely a claim about the document. */
const LONE_ONE = /\bone\b(?!\s+(?:hundred|thousand|lakh|crore))/gi;

export type LineIndex = {
  byId: Map<number, DocLine>;
  numbers: Map<number, Set<number>>;
  all: Set<number>;
};

export function indexLines(lines: DocLine[]): LineIndex {
  const numbers = new Map(lines.map((line) => [line.id, findNumbers(line.text.replace(CLAUSE_NUMBER, ''))]));
  const all = new Set<number>();
  for (const set of numbers.values()) for (const n of set) all.add(n);
  return { byId: new Map(lines.map((line) => [line.id, line])), numbers, all };
}

function numbersNear(index: LineIndex, ids: number[]): Set<number> {
  const near = new Set<number>();
  for (const id of ids) {
    for (let i = id - REACH; i <= id + REACH; i++) {
      for (const n of index.numbers.get(i) ?? []) near.add(n);
    }
  }
  return near;
}

export function cleanCitations(index: LineIndex, ids: readonly (number | undefined)[]): number[] {
  const real = ids.filter((id): id is number => id !== undefined && index.byId.has(id));
  return [...new Set(real)].sort((a, b) => a - b);
}

/** The model sometimes types "[L18-L19]" into its text as well as citing it. */
export const withoutLineTags = (text: string) =>
  text.replace(/\s*[[(]\s*L\d+(?:\s*[-–,]\s*L?\d+)*\s*[\])]/g, '');

/** Numbers from sums such as "4 days × ₹500 = ₹2,000", if the sum is right. */
function numbersFromSums(text: string, isKnown: (n: number) => boolean): Set<number> {
  const accepted = new Set<number>();
  const number = '₹?\\s*(\\d[\\d,]*(?:\\.\\d+)?)';
  const sum = new RegExp(`${number}[^\\d×=]{0,24}×\\s*${number}[^\\d×=]{0,24}=\\s*${number}`, 'gu');
  for (const match of toAsciiDigits(text).matchAll(sum)) {
    const [a, b, total] = match.slice(1).map((digits) => Number(digits.replace(/,/g, '')));
    if (a * b === total && isKnown(a) && isKnown(b)) for (const n of [a, b, total]) accepted.add(n);
  }
  return accepted;
}

/**
 * Checks one statement: `texts` are the parts of it that may contain numbers, and
 * `given` holds numbers the reader brought up, which need no source.
 */
export function checkStatement(
  index: LineIndex,
  cited: readonly (number | undefined)[],
  texts: (string | null | undefined)[],
  given: ReadonlySet<number> = new Set(),
): { lines: number[]; check: Check } {
  const lines = cleanCitations(index, cited);
  const text = texts.filter(Boolean).join(' \n ');
  const sums = numbersFromSums(text, (n) => index.all.has(n) || given.has(n));
  const claimed = [...findNumbers(text.replace(LONE_ONE, ' '))].filter((n) => !sums.has(n) && !given.has(n));
  const missingFrom = (ids: number[]) => {
    const near = numbersNear(index, ids);
    return claimed.filter((n) => !near.has(n));
  };

  const missing = missingFrom(lines);
  if (missing.length === 0) return { lines, check: lines.length > 0 ? 'confirmed' : 'unconfirmed' };
  if (missing.some((n) => !index.all.has(n))) return { lines, check: 'unconfirmed' };

  // Every number is somewhere in the document, just not where the model said.
  // Point at the line too if it is the only one with that number, or close by.
  const moved = new Set(lines);
  for (const n of missing) {
    const homes = [...index.numbers].filter(([, set]) => set.has(n)).map(([id]) => id);
    const distance = (id: number) => Math.min(...lines.map((cited) => Math.abs(cited - id)));
    const nearest = homes.reduce((best, id) => (distance(id) < distance(best) ? id : best));
    if (homes.length === 1 || distance(nearest) <= NEARBY) moved.add(nearest);
  }
  const corrected = [...moved].sort((a, b) => a - b);
  return missingFrom(corrected).length === 0 ? { lines: corrected, check: 'moved' } : { lines, check: 'unconfirmed' };
}

export function checkAll<T extends { lines: readonly number[] }>(
  index: LineIndex,
  items: T[],
  textsOf: (item: T) => (string | null | undefined)[],
  given?: ReadonlySet<number>,
): Checked<T>[] {
  return items.map((item) => ({ ...item, ...checkStatement(index, item.lines, textsOf(item), given) }));
}

/** True when the document itself contains this date near the cited lines. */
export function dateIsWritten(index: LineIndex, isoDate: string, cited: number[]): boolean {
  // Join neighbours: "1st January" and "2027" may be on different lines.
  return cited.some((id) => {
    const around = [id - 1, id, id + 1].map((i) => index.byId.get(i)?.text ?? '').join(' ');
    return findDates(around).some((d) => d.iso === isoDate);
  });
}

export type Leftover = { text: string; line: number; kind: 'amount' | 'date' };

/** Amounts and dates in the document that the explanation never mentions. */
export function findLeftovers(lines: DocLine[], explained: string[], explainedDates: (string | null)[]): Leftover[] {
  const amounts = findNumbers(explained.join(' \n '));
  const dates = new Set(explainedDates);
  const leftovers: Leftover[] = [];
  lines.forEach((line, i) => {
    for (const { value, text } of findAmounts(line.text)) {
      if (amounts.has(value)) continue;
      amounts.add(value); // list each one once
      leftovers.push({ text, line: line.id, kind: 'amount' });
    }
    // A date may run on into the next line. Only take those that start here.
    const joined = `${line.text} ${lines[i + 1]?.text ?? ''}`;
    for (const { iso, text, index } of findDates(joined)) {
      if (index >= line.text.length || dates.has(iso)) continue;
      dates.add(iso);
      leftovers.push({ text, line: line.id, kind: 'date' });
    }
  });
  return leftovers;
}

/** True when both texts use exactly the same numbers. Used for translations. */
export function sameNumbers(a: string, b: string): boolean {
  const left = findNumbers(a);
  const right = findNumbers(b);
  // English number words have no counterpart in other scripts, so compare digits.
  const digits = (text: string) => new Set([...findNumbers(text.replace(/[A-Za-z]+/g, ' '))]);
  for (const n of digits(a)) if (!right.has(n)) return false;
  for (const n of digits(b)) if (!left.has(n)) return false;
  return true;
}

/** English words left behind in a translation. Short abbreviations are fine. */
export const englishLeftIn = (text: string): string[] =>
  (text.replace(/\{\w+\}/g, '').match(/[A-Za-z]{4,}/g) ?? []).filter((word) => word !== 'Google');
