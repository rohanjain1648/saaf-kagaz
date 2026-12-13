import { describe, expect, it } from 'vitest';
import { findAmounts, findDates, findNumbers, isRealDate, toAsciiDigits } from '@/lib/numbers';

describe('findNumbers', () => {
  it('reads Indian digit grouping', () => {
    expect(findNumbers('Rs. 1,85,000/- only')).toContain(185000);
  });
  it('reads digits in Indian scripts', () => {
    expect(toAsciiDigits('₹१८,५०० / ১৮,৫০০ / ୧୮,୫୦୦ / ௧௮,௫௦௦')).toBe('₹18,500 / 18,500 / 18,500 / 18,500');
  });
  it('reads lakh and crore', () => {
    expect(findNumbers('Rs 1.85 lakhs')).toContain(185000);
  });
  it('reads amounts written in words', () => {
    expect(findNumbers('Rupees One Lakh Eighty Five Thousand only')).toContain(185000);
    expect(findNumbers('eighteen thousand five hundred')).toContain(18500);
    expect(findNumbers('a period of eleven months')).toContain(11);
  });
  it('does not invent numbers from plain text', () => {
    expect([...findNumbers('The tenant shall keep the house clean')]).toEqual([]);
  });
});

describe('findDates', () => {
  it.each([
    ['1st January 2027', '2027-01-01'],
    ['28 December, 2026', '2026-12-28'],
    ['on this 10th day of December 2026', '2026-12-10'],
    ['05/01/2027', '2027-01-05'],
    ['5.1.27', '2027-01-05'],
    ['January 5, 2027', '2027-01-05'],
  ])('reads %s', (text, expected) => {
    expect(findDates(text).map((d) => d.iso)).toEqual([expected]);
  });
  it('rejects dates that do not exist', () => {
    expect(findDates('31/02/2027')).toEqual([]);
    expect(isRealDate('2027-02-31')).toBe(false);
  });
});

describe('findAmounts', () => {
  it('finds money but not other numbers', () => {
    const text = 'Rent of Rs. 18,500/- for 11 months, plus ₹500 per day and 2,500/- upkeep';
    expect(findAmounts(text).map((a) => a.value)).toEqual([18500, 500, 2500]);
  });
});
