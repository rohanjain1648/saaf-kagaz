/** What the model must return. Descriptions are part of the prompt. */
import { z } from 'zod';
import { LANG_CODES } from './languages';
import { NORM_IDS } from './norms';

const lines = z
  .array(z.number().int())
  .describe('Line numbers (the number after L) that state this. Cite every line the statement relies on. Never empty.');

export const statement = z.object({ text: z.string(), lines });

const warning = z.object({
  title: z.string().describe('The problem in at most 8 words'),
  why: z.string().describe('Why this could hurt the reader: what would happen to them, using only numbers that are in the document'),
  level: z.enum(['high', 'medium']).describe('high: could cost a lot of money, the home, or safety'),
  normId: z.enum(NORM_IDS).nullable().describe('The matching entry from the list of usual terms, or null'),
  askFor: z.string().describe('One sentence the reader can say to ask for a fairer term'),
  lines,
});

export const explanation = z.object({
  title: z.string().describe('What this document is, in 2 to 6 words'),
  isRental: z.boolean().describe('True for a home rent, lease, leave-and-licence or paying-guest agreement'),
  summary: z
    .array(statement)
    .describe('4 to 6 sentences that give the whole picture, most important first. One idea per sentence.'),
  simple: z
    .array(statement)
    .describe('The same picture in 5 to 8 very short sentences of at most 8 words, for someone who reads slowly. Only the commonest words.'),
  money: z
    .array(
      z.object({
        label: z.string().describe('What the payment is for, 1 to 4 words'),
        amount: z.string().describe('The amount only, for example ₹18,500 or 10%'),
        detail: z.string().describe('When it is due, how often, and to whom, in one short sentence'),
        lines,
      }),
    )
    .describe('Every sum of money in the document, including fees, penalties and deductions'),
  deadlines: z
    .array(
      z.object({
        label: z.string().describe('What has to happen, starting with a verb'),
        when: z.string().describe('The date or time limit, in the language of the reader'),
        date: z
          .string()
          .nullable()
          .describe('YYYY-MM-DD if the document gives a calendar date or one follows directly from it. For something that repeats, the first date it falls on after the start of the agreement: rent due by the 5th of each month from 1 January 2027 is 2027-01-05. Otherwise null.'),
        repeats: z.enum(['none', 'monthly', 'yearly']),
        ifMissed: z.string().nullable().describe('What the document says happens if it is missed; null if it does not say'),
        lines,
      }),
    )
    .describe('Every date, notice period and time limit'),
  duties: z
    .array(
      z.object({
        text: z.string().describe('What the reader must or must not do, starting with a verb'),
        ifNot: z.string().nullable().describe('What the document says happens otherwise; null if it does not say'),
        lines,
      }),
    )
    .describe('What the reader must do or must not do, apart from paying on time'),
  clauses: z
    .array(
      z.object({
        line: z.number().int().describe('First line of the clause'),
        worst: z.string().describe('The worst this clause lets the other party do, in at most 10 English words. Not shown to the reader.'),
        warnings: z
          .array(warning)
          .describe('Empty if the clause is ordinary and fair. One warning for each way it is unusual, one-sided or risky.'),
      }),
    )
    .describe('Every clause of the document in order, none left out'),
  steps: z
    .array(
      z.object({
        text: z.string().describe('One action, starting with a verb'),
        by: z.string().nullable().describe('Deadline in words, or null'),
        lines,
      }),
    )
    .describe('4 to 8 next steps in the order to do them'),
});

export type Explanation = z.infer<typeof explanation>;

export const answer = z.object({
  found: z.boolean().describe('False if the document does not answer the question'),
  answer: z
    .array(statement)
    .describe('1 to 4 sentences that answer the question, each with its lines. Empty when found is false.'),
  askThem: z
    .string()
    .nullable()
    .describe('When found is false: one short question the reader could put to the other party. Otherwise null.'),
});
export type Answer = z.infer<typeof answer>;

export const transcript = z.object({
  isDocument: z.boolean().describe('False if the picture is not a page with text'),
  lines: z.array(z.string()).describe('Each printed line, top to bottom, exactly as written'),
  hardToRead: z.boolean().describe('True if any part could not be read with confidence'),
});

export const comparison = z.object({
  changes: z.array(
    z.object({
      change: z.number().int().describe('The number of the change being explained'),
      title: z.string().describe('What changed, in at most 8 words'),
      before: z.string().describe('What the first version said, in plain words'),
      after: z.string().describe('What the second version says, in plain words'),
      effect: z.enum(['better', 'worse', 'same']).describe('For the reader'),
      why: z.string().describe('What this means for the reader, in one sentence'),
    }),
  ),
});
export type Comparison = z.infer<typeof comparison>;

/* ---------- What the browser may send ---------- */

const MAX_CHARS = 90_000;

const docLines = z
  .array(z.object({ id: z.number().int().positive(), page: z.number().int().positive(), text: z.string().max(2_000) }))
  .min(1)
  .max(2_500)
  .refine((all) => all.reduce((n, l) => n + l.text.length, 0) <= MAX_CHARS, 'Document is too long');

export const lang = z.enum(LANG_CODES);

export const readRequest = z.object({
  image: z.string().max(4_200_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
});
export const explainRequest = z.object({ lang, lines: docLines });
export const translateRequest = z.object({ lang, texts: z.array(z.string().max(2_000)).min(1).max(400) });
export const askRequest = z.object({
  lang,
  lines: docLines,
  question: z.string().trim().min(1).max(600),
  history: z.array(z.object({ question: z.string().max(600), answer: z.string().max(4_000) })).max(6),
});
export const compareRequest = z.object({
  lang,
  changes: z
    .array(z.object({ before: z.string().max(6_000), after: z.string().max(6_000) }))
    .min(1)
    .max(60),
});
