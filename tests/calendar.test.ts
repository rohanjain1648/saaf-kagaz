import { describe, expect, it } from 'vitest';
import { toIcs } from '@/lib/calendar';

describe('toIcs', () => {
  it('makes an all-day event that repeats and reminds', () => {
    const ics = toIcs({ title: 'Pay rent, ₹18,500', details: 'L5', date: '2027-01-31', repeats: 'monthly' });
    expect(ics).toContain('DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201');
    expect(ics).toContain('SUMMARY:Pay rent\\, ₹18\\,500');
    expect(ics).toContain('RRULE:FREQ=MONTHLY');
    expect(ics).toContain('TRIGGER:-P2D');
  });
  it('folds long lines without breaking letters', () => {
    const title = 'किराया जमा करें '.repeat(12).trim();
    const ics = toIcs({ title, details: '', date: '2027-01-05', repeats: 'none' });
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.replace(/\r\n /g, '')).toContain(`SUMMARY:${title}`);
  });
});
