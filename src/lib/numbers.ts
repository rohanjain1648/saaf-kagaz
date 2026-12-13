/**
 * Finds numbers and dates in text, in any Indian script, so that plain code can
 * compare what the AI wrote with what the document says.
 */

/** First code point of each script's run of ten digits. */
const DIGIT_ZEROS = [
  0x0966, // Devanagari
  0x09e6, // Bengali
  0x0a66, // Gurmukhi
  0x0ae6, // Gujarati
  0x0b66, // Odia
  0x0be6, // Tamil
  0x0c66, // Telugu
  0x0ce6, // Kannada
  0x0d66, // Malayalam
  0x0660, // Arabic-Indic
  0x06f0, // Extended Arabic-Indic (Urdu)
];

export function toAsciiDigits(text: string): string {
  return text.replace(/\p{Nd}/gu, (ch) => {
    const code = ch.codePointAt(0)!;
    const zero = DIGIT_ZEROS.find((z) => code >= z && code <= z + 9);
    return zero === undefined ? ch : String(code - zero);
  });
}

const UNITS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = {
  hundred: 100, thousand: 1_000, lakh: 100_000, lakhs: 100_000, lac: 100_000,
  lacs: 100_000, crore: 10_000_000, crores: 10_000_000,
};

/** "eighteen thousand five hundred" -> 18500. Agreements often use words only. */
function wordNumbers(text: string): number[] {
  const found: number[] = [];
  let total = 0;
  let current = 0;
  let open = false;
  const close = () => {
    if (open) found.push(total + current);
    total = 0;
    current = 0;
    open = false;
  };
  for (const word of text.toLowerCase().split(/[^a-z]+/)) {
    if (word in UNITS) {
      current += UNITS[word];
      open = true;
    } else if (word in SCALES && open) {
      if (word === 'hundred') current *= 100;
      else {
        total += current * SCALES[word];
        current = 0;
      }
    } else if (!(word === 'and' && open)) {
      close();
    }
  }
  close();
  return found;
}

/** Every number in the text, in digits or English words. */
export function findNumbers(text: string): Set<number> {
  const ascii = toAsciiDigits(text);
  const numbers = new Set<number>(wordNumbers(ascii));
  const pattern = /(\d[\d,]*(?:\.\d+)?)(?:\s*(lakhs?|lacs?|crores?))?/gi;
  for (const [, digits, scale] of ascii.matchAll(pattern)) {
    const value = Number(digits.replace(/,/g, ''));
    if (Number.isNaN(value)) continue;
    numbers.add(scale ? value * SCALES[scale.toLowerCase()] : value);
  }
  return numbers;
}

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

export type FoundDate = { iso: string; text: string; index: number };

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Dates written in full. Numeric dates are read day first, as in India. */
export function findDates(text: string): FoundDate[] {
  const ascii = toAsciiDigits(text);
  const found: FoundDate[] = [];
  const add = (y: string, m: number, d: string, match: RegExpMatchArray) => {
    const year = y.length === 2 ? 2000 + Number(y) : Number(y);
    const value = iso(year, m, Number(d));
    if (isRealDate(value)) found.push({ iso: value, text: match[0], index: match.index! });
  };
  for (const m of ascii.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/g)) {
    add(m[3], Number(m[2]), m[1], m);
  }
  for (const m of ascii.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    add(m[1], Number(m[2]), m[3], m);
  }
  const month = `(${MONTHS.map((name) => `${name.slice(0, 3)}(?:${name.slice(3)})?`).join('|')}|sept)\\.?`;
  const monthIndex = (name: string) =>
    MONTHS.findIndex((full) => full.startsWith(name.toLowerCase().slice(0, 3))) + 1;
  const dayFirst = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:day\\s+of\\s+)?${month},?\\s+(\\d{4})\\b`, 'gi');
  for (const m of ascii.matchAll(dayFirst)) add(m[3], monthIndex(m[2]), m[1], m);
  const monthFirst = new RegExp(`\\b${month}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi');
  for (const m of ascii.matchAll(monthFirst)) add(m[3], monthIndex(m[1]), m[2], m);
  return found.sort((a, b) => a.index - b.index);
}

export type FoundAmount = { value: number; text: string; index: number };

/** Sums of money: anything marked Rs, INR, ₹ or followed by "/-". */
export function findAmounts(text: string): FoundAmount[] {
  const ascii = toAsciiDigits(text);
  const found: FoundAmount[] = [];
  const pattern = /(?:(?:rs\.?|inr|₹)\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(lakhs?|lacs?|crores?))?(?:\s*\/-)?)|(?:(\d[\d,]*)\s*\/-)/gi;
  for (const m of ascii.matchAll(pattern)) {
    const value = Number((m[1] ?? m[3]).replace(/,/g, '')) * (m[2] ? SCALES[m[2].toLowerCase()] : 1);
    if (value > 0) found.push({ value, text: m[0].trim(), index: m.index! });
  }
  return found;
}
