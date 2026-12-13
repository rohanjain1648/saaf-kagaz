import { describe, expect, it } from 'vitest';
import { findChanges } from '@/lib/changes';

const doc = (...texts: string[]) => texts.map((text, i) => ({ id: i + 1, page: 1, text }));

describe('findChanges', () => {
  it('ignores text that only moved to another line', () => {
    expect(findChanges(doc('The rent is Rs. 18,500 a', 'month.'), doc('The rent is', 'Rs. 18,500 a month.'))).toEqual([]);
  });
  it('finds a changed amount and points at its line in both versions', () => {
    const [change, ...rest] = findChanges(doc('Intro', 'The rent is Rs. 18,500 a month.'), doc('Intro', 'The rent is Rs. 19,500 a month.'));
    expect(rest).toEqual([]);
    expect(change).toMatchObject({ beforeLines: [2], afterLines: [2] });
    expect(change.before).toContain('18,500');
    expect(change.after).toContain('19,500');
  });
  it('finds an added clause', () => {
    const changes = findChanges(doc('One.', 'Two.'), doc('One.', 'No visitors after ten at night.', 'Two.'));
    expect(changes).toHaveLength(1);
    expect(changes[0].afterLines).toEqual([2]);
  });
});
