/** Turns the model's raw explanation into a checked report. */
import type { Explanation } from './schema';
import type { Checked, DocLine } from './types';
import { checkAll, dateIsWritten, findLeftovers, indexLines, type Leftover } from './verify';
import { isRealDate } from './numbers';

type Items<K extends keyof Explanation> = Explanation[K] extends (infer T)[] ? T : never;

export type Deadline = Checked<Items<'deadlines'>> & {
  /** False when the AI worked the date out, for example "11 months from the start". */
  dateWritten: boolean;
};

export type Report = {
  title: string;
  isRental: boolean;
  summary: Checked<Items<'summary'>>[];
  simple: Checked<Items<'simple'>>[];
  money: Checked<Items<'money'>>[];
  deadlines: Deadline[];
  duties: Checked<Items<'duties'>>[];
  warnings: Checked<Items<'warnings'>>[];
  steps: Checked<Items<'steps'>>[];
  leftovers: Leftover[];
};

export function buildReport(raw: Explanation, lines: DocLine[]): Report {
  const index = indexLines(lines);
  const money = checkAll(index, raw.money, (m) => [m.amount, m.detail]);
  const duties = checkAll(index, raw.duties, (d) => [d.text, d.ifNot]);
  const warnings = checkAll(index, raw.warnings, (w) => [w.title]);
  const deadlines = checkAll(index, raw.deadlines, (d) => [d.ifMissed]).map((d) => {
    const date = d.date && isRealDate(d.date) ? d.date : null;
    return { ...d, date, dateWritten: date !== null && dateIsWritten(index, date, d.lines) };
  });
  const explained = [...money, ...duties, ...warnings, ...deadlines];
  return {
    title: raw.title,
    isRental: raw.isRental,
    summary: checkAll(index, raw.summary, (s) => [s.text]),
    simple: checkAll(index, raw.simple, (s) => [s.text]),
    money,
    deadlines: deadlines.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')),
    duties,
    warnings: warnings
      .map((w) => ({ ...w, normId: raw.isRental ? w.normId : null }))
      .sort((a, b) => Number(b.level === 'high') - Number(a.level === 'high')),
    steps: checkAll(index, raw.steps, (s) => [s.text, s.by]),
    leftovers: findLeftovers(
      lines,
      explained.flatMap((item) => item.lines),
      money.map((m) => m.amount),
    ),
  };
}

/** Fields that hold codes or come straight from the document. */
const NOT_PROSE = new Set(['leftovers', 'lines', 'check', 'date', 'repeats', 'level', 'normId']);

/** Rebuilds a report with every piece of prose passed through `change`. */
export function mapProse<T>(value: T, change: (text: string) => string): T {
  if (typeof value === 'string') return change(value) as T;
  if (Array.isArray(value)) return value.map((item) => mapProse(item, change)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, NOT_PROSE.has(key) ? item : mapProse(item, change)]),
    ) as T;
  }
  return value;
}

export function proseOf(report: Report): string[] {
  const texts: string[] = [];
  mapProse(report, (text) => (texts.push(text), text));
  return texts;
}
