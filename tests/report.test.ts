import { describe, expect, it } from 'vitest';
import { buildReport, mapProse, proseOf } from '@/lib/report';
import type { Explanation } from '@/lib/schema';

const lines = [
  'Rent is Rs. 18,500/- a month from 1st January 2027',
  'for 11 months.',
  'A late fee of Rs. 500/- a day applies.',
  'The owner may enter at any time.',
].map((text, i) => ({ id: i + 1, page: 1, text }));

const raw: Explanation = {
  title: 'Rent agreement',
  isRental: true,
  summary: [{ text: 'Rent is ₹18,500 a month.', lines: [1] }],
  simple: [],
  money: [{ label: 'Rent', amount: '₹18,500', detail: 'Every month', lines: [1] }],
  deadlines: [
    { label: 'Leave the house', when: 'After 11 months', date: '2027-11-30', repeats: 'none', ifMissed: null, lines: [1, 2] },
    { label: 'Start', when: '1 January 2027', date: '2027-01-01', repeats: 'none', ifMissed: null, lines: [1] },
  ],
  duties: [],
  clauses: [
    { line: 1, worst: 'nothing', warnings: [] },
    {
      line: 4,
      worst: 'walk in unannounced',
      warnings: [
        { title: 'Medium', why: '', level: 'medium', normId: null, askFor: '', lines: [4] },
        { title: 'Owner can walk in', why: 'Without even 24 hours notice', level: 'high', normId: 'entry-notice', askFor: '', lines: [4] },
      ],
    },
  ],
  steps: [],
};

describe('buildReport', () => {
  const report = buildReport(raw, lines);
  it('sorts deadlines by date and tells written dates from worked-out ones', () => {
    expect(report.deadlines.map((d) => [d.label, d.dateWritten])).toEqual([['Start', true], ['Leave the house', false]]);
  });
  it('puts the worst warning first', () => {
    expect(report.warnings[0].title).toBe('Owner can walk in');
  });
  it('lets a warning quote the rule it is compared with', () => {
    expect(report.warnings[0].check).toBe('confirmed');
  });
  it('drops rental rules when the document is not a rental', () => {
    expect(buildReport({ ...raw, isRental: false }, lines).warnings[0].normId).toBeNull();
  });
});

describe('mapProse', () => {
  it('changes words but not codes, dates or citations', () => {
    const report = buildReport(raw, lines);
    const loud = mapProse(report, (t) => t.toUpperCase());
    expect(loud.summary[0]).toEqual({ text: 'RENT IS ₹18,500 A MONTH.', lines: [1], check: 'confirmed' });
    expect(loud.deadlines[0].date).toBe('2027-01-01');
    expect(loud.warnings[0].level).toBe('high');
    expect(proseOf(loud)).toEqual(proseOf(report).map((t) => t.toUpperCase()));
  });
});
