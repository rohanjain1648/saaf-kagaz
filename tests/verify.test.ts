import { describe, expect, it } from 'vitest';
import { checkStatement, dateIsWritten, englishLeftIn, findLeftovers, indexLines, sameNumbers, withoutLineTags } from '@/lib/verify';
import { findNumbers } from '@/lib/numbers';
import type { DocLine } from '@/lib/types';

const lines: DocLine[] = [
  'RENTAL AGREEMENT',
  'This agreement starts on 1st January 2027 and runs for',
  'eleven (11) months.',
  'The parties agree as follows.',
  'The monthly rent is Rs. 18,500/- payable on or before',
  'the 5th day of each month.',
  'The tenant shall keep the house clean.',
  'A deposit of Rs. 1,85,000/- shall be paid.',
  'The house has a blue door.',
  'A late fee of Rs. 500/- per day shall apply.',
].map((text, i) => ({ id: i + 1, page: 1, text }));
const index = indexLines(lines);

describe('checkStatement', () => {
  it('confirms a number on the cited line', () => {
    expect(checkStatement(index, [5], ['Pay ₹18,500 every month'])).toEqual({ lines: [5], check: 'confirmed' });
  });
  it('confirms a number on the next line of the same clause', () => {
    expect(checkStatement(index, [5], ['Pay ₹18,500 by the 5th']).check).toBe('confirmed');
  });
  it('understands digits in the reader’s script', () => {
    expect(checkStatement(index, [5], ['हर महीने ₹१८,५०० दें']).check).toBe('confirmed');
  });
  it('moves a wrong citation to the line that has the number', () => {
    expect(checkStatement(index, [1], ['The deposit is ₹1,85,000'])).toEqual({ lines: [1, 8], check: 'moved' });
  });
  it('flags a number that is not in the document', () => {
    expect(checkStatement(index, [5], ['Pay ₹19,500 every month']).check).toBe('unconfirmed');
  });
  it('drops lines that do not exist', () => {
    expect(checkStatement(index, [99], ['Keep the house clean'])).toEqual({ lines: [], check: 'unconfirmed' });
  });
});

describe('checkStatement, false alarms', () => {
  const doc = [
    '2. Rent. Pay on or before the 5th day of every month',
    'by bank transfer.',
    '3. Late payment. If rent is late the tenant shall',
    'pay Rs. 500/- for each day.',
    '7. Lock-in period. The tenant shall not leave early.',
    'The term begins on 1st January',
    '2027 for the flat.',
    '8. Visitors. Overnight guests need permission.',
  ].map((text, i) => ({ id: i + 1, page: 1, text }));
  const small = indexLines(doc);

  it('does not read "one-sided" as a number', () => {
    expect(checkStatement(small, [5], ['This is a one-sided term']).check).toBe('confirmed');
  });
  it('accepts a number from a clause close by, and cites it', () => {
    expect(checkStatement(small, [4], ['₹500 a day after the 5th'])).toEqual({ lines: [1, 4], check: 'moved' });
  });
  it('does not mistake a clause number for a fact', () => {
    expect(checkStatement(small, [5], ['You cannot leave for 7 months']).check).toBe('unconfirmed');
  });
  it('accepts a date that is written elsewhere, over two lines', () => {
    expect(checkStatement(small, [2], ['Start paying on 1 January 2027']).check).toBe('moved');
  });
});

describe('checkStatement, sums', () => {
  const given = findNumbers('What if I pay 4 days late?');
  it('confirms a correct sum that uses a number from the document', () => {
    expect(checkStatement(index, [10], ['4 days × ₹500 = ₹2,000'], given).check).toBe('confirmed');
    expect(checkStatement(index, [10], ['4 दिन × ₹500 = ₹2,000'], given).check).toBe('confirmed');
  });
  it('flags a wrong sum', () => {
    expect(checkStatement(index, [10], ['4 days × ₹500 = ₹2,500'], given).check).toBe('unconfirmed');
  });
  it('flags a correct sum on a made-up number', () => {
    expect(checkStatement(index, [10], ['4 days × ₹700 = ₹2,800'], given).check).toBe('unconfirmed');
  });
});

describe('withoutLineTags', () => {
  it('removes citations the model typed into its text', () => {
    expect(withoutLineTags('You must pay ₹500 [L18-L19]. Then leave (L3, L4).')).toBe('You must pay ₹500. Then leave.');
    expect(withoutLineTags('Pay rent [L5].')).toBe('Pay rent.');
    expect(withoutLineTags('Flat (302) on the 5th')).toBe('Flat (302) on the 5th');
  });
});

describe('dateIsWritten', () => {
  it('tells written dates from worked-out ones', () => {
    expect(dateIsWritten(index, '2027-01-01', [2])).toBe(true);
    expect(dateIsWritten(index, '2027-11-30', [2])).toBe(false);
  });
});

describe('findLeftovers', () => {
  it('lists amounts and dates nobody explained', () => {
    expect(findLeftovers(lines, ['Rent is ₹18,500', 'Deposit is ₹1,85,000'], [])).toEqual([
      { text: '1st January 2027', line: 2, kind: 'date' },
      { text: 'Rs. 500/-', line: 10, kind: 'amount' },
    ]);
  });
  it('is not fooled when the line next to it was explained', () => {
    const doc = ['Late fee of Rs. 500/- a day.', 'Upkeep of Rs. 2,500/- a month.'].map((text, i) => ({ id: i + 1, page: 1, text }));
    expect(findLeftovers(doc, ['₹500 a day'], []).map((l) => l.text)).toEqual(['Rs. 2,500/-']);
  });
  it('finds a date that is split over two lines, and skips explained ones', () => {
    const doc = ['Balance to be paid before 28th', 'December 2026, failing which'].map((text, i) => ({ id: i + 1, page: 1, text }));
    expect(findLeftovers(doc, [], []).map((l) => l.text)).toEqual(['28th December 2026']);
    expect(findLeftovers(doc, [], ['2026-12-28'])).toEqual([]);
  });
});

describe('sameNumbers', () => {
  it('accepts a translation that keeps the numbers', () => {
    expect(sameNumbers('Pay ₹18,500 by the 5th', '5 तारीख तक ₹18,500 दें')).toBe(true);
  });
  it('rejects one that changes or loses a number', () => {
    expect(sameNumbers('Pay ₹18,500', '₹1,850 दें')).toBe(false);
    expect(sameNumbers('Pay ₹18,500', 'किराया दें')).toBe(false);
  });
});

describe('englishLeftIn', () => {
  it('finds words the reader may not be able to read', () => {
    expect(englishLeftIn('मालिक आपका पूरा deposit रख लेगा')).toEqual(['deposit']);
    expect(englishLeftIn('Google का AI {total} PDF और PAN')).toEqual([]);
  });
});
