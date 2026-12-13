import { describe, expect, it } from 'vitest';
import { buildLines, needsVision } from '@/lib/lines';

const piece = (text: string, x: number, y: number, width = text.length * 6) => ({ text, x, y, width, height: 12 });

describe('buildLines', () => {
  it('joins pieces on a row in reading order', () => {
    const lines = buildLines([piece('rent', 60, 100), piece('Monthly', 10, 100.5, 45), piece('Next', 10, 120)], 600, 800);
    expect(lines.map((l) => l.text)).toEqual(['Monthly rent', 'Next']);
  });
  it('keeps table columns apart', () => {
    expect(buildLines([piece('Rent', 10, 50), piece('18,500', 200, 50)], 600, 800)[0].text).toBe('Rent | 18,500');
  });
  it('gives boxes as fractions of the page', () => {
    const { box } = buildLines([piece('Rent', 60, 400, 300)], 600, 800)[0];
    expect(box.x).toBeCloseTo(0.1);
    expect(box.w).toBeCloseTo(0.5);
  });
});

describe('needsVision', () => {
  const lines = buildLines([piece('A long enough line of ordinary text for a page', 10, 50)], 600, 800);
  it('trusts ordinary text', () => expect(needsVision(lines, ['Times-Roman'])).toBe(false));
  it('reads scans as pictures', () => expect(needsVision([], [])).toBe(true));
  it('reads old Hindi fonts as pictures', () => expect(needsVision(lines, ['ABCDEE+Kruti Dev 010'])).toBe(true));
});
