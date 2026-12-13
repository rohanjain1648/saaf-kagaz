import { describe, expect, it } from 'vitest';
import { hidePersonal } from '@/lib/privacy';

describe('hidePersonal', () => {
  it.each([
    ['Aadhaar No. 1234 5678 9012', 'Aadhaar No. [Aadhaar hidden]'],
    ['PAN ABCDE1234F', 'PAN [PAN hidden]'],
    ['Mob: +91 98765 43210', 'Mob: [phone hidden]'],
    ['Mob: 9876543210', 'Mob: [phone hidden]'],
    ['a.behera@example.com', '[email hidden]'],
    ['A/c 123456789012345', 'A/c [number hidden]'],
    ['मो. ९८७६५४३२१०', 'मो. [phone hidden]'],
  ])('%s', (text, expected) => expect(hidePersonal(text)).toBe(expected));

  it('leaves money, dates and addresses alone', () => {
    const text = 'Rs. 1,85,000/- by 28/12/2026 for Flat No. 302, Bengaluru 560001, ₹१८,५००';
    expect(hidePersonal(text)).toBe(text);
  });
});
