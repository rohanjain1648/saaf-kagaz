/** Finds where two versions of a document differ, ignoring line breaks. */
import { diffArrays } from 'diff';
import type { DocLine } from './types';

type Word = { text: string; line: number };
export type Change = {
  /** The differing words with a little context, for the model and the reader. */
  before: string;
  after: string;
  beforeLines: number[];
  afterLines: number[];
};

/** Changes closer together than this are shown as one. */
const JOIN_GAP = 4;
const CONTEXT = 12;

const wordsOf = (lines: DocLine[]): Word[] =>
  lines.flatMap((line) => line.text.split(/\s+/).filter(Boolean).map((text) => ({ text, line: line.id })));

const linesOf = (words: Word[]) => [...new Set(words.map((w) => w.line))];

export function findChanges(first: DocLine[], second: DocLine[]): Change[] {
  const a = wordsOf(first);
  const b = wordsOf(second);
  const parts = diffArrays(a, b, { comparator: (x, y) => x.text === y.text });

  const spans: { a: [number, number]; b: [number, number] }[] = [];
  let i = 0;
  let j = 0;
  for (const part of parts) {
    const n = part.value.length;
    if (part.removed || part.added) {
      const last = spans.at(-1);
      const span =
        last && i - last.a[1] <= JOIN_GAP && j - last.b[1] <= JOIN_GAP
          ? last
          : (spans.push({ a: [i, i], b: [j, j] }), spans.at(-1)!);
      if (part.removed) i += n;
      else j += n;
      span.a[1] = i;
      span.b[1] = j;
    } else {
      i += n;
      j += n;
    }
  }

  const withContext = (words: Word[], [from, to]: [number, number]) =>
    words.slice(Math.max(0, from - CONTEXT), to + CONTEXT).map((w) => w.text).join(' ');
  // A pure insertion or removal has no words on one side; point at its neighbour.
  const at = (words: Word[], [from, to]: [number, number]) =>
    linesOf(to > from ? words.slice(from, to) : words.slice(Math.max(0, from - 1), from));

  return spans.map((span) => ({
    before: withContext(a, span.a),
    after: withContext(b, span.b),
    beforeLines: at(a, span.a),
    afterLines: at(b, span.b),
  }));
}
