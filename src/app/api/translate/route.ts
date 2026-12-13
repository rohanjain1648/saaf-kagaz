import { z } from 'zod';
import type { LangCode } from '@/lib/languages';
import { translateRequest } from '@/lib/schema';
import { englishLeftIn, sameNumbers } from '@/lib/verify';
import { route } from '@/server/guard';
import { runObject } from '@/server/models';
import { translateInstructions } from '@/server/prompts';

export const maxDuration = 300;

const translated = z.object({ texts: z.array(z.object({ n: z.number().int(), text: z.string() })) });

/** Returns only translations that kept every number. */
async function translate(lang: LangCode, texts: Map<number, string>, signal: AbortSignal) {
  const result = await runObject({
    task: 'translate',
    patience: 50_000,
    schema: translated,
    instructions: translateInstructions(lang),
    messages: [{ role: 'user', content: JSON.stringify([...texts].map(([n, text]) => ({ n, text }))) }],
    signal,
  });
  const good = new Map<number, string>();
  for (const { n, text } of result.texts) {
    const original = texts.get(n);
    if (original !== undefined && text.trim() && sameNumbers(original, text)) good.set(n, text);
  }
  return good;
}

/**
 * Translates an explanation that has already been checked, so switching language
 * can't change the facts. Texts that lost a number or kept English words are tried
 * once more. A text whose numbers never survive is left as it was.
 */
export const POST = route('translate', 40, translateRequest, async ({ lang, texts }, request) => {
  const wanted = new Map(texts.map((text, n) => [n, text] as const).filter(([, text]) => text.trim()));
  const done = await translate(lang, wanted, request.signal);

  const isFine = (n: number) => done.has(n) && (lang === 'en' || englishLeftIn(done.get(n)!).length === 0);
  const again = new Map([...wanted].filter(([n]) => !isFine(n)));
  if (again.size > 0) {
    const retry = await translate(lang, again, request.signal).catch(() => new Map<number, string>());
    for (const [n, text] of retry) done.set(n, text);
  }
  return Response.json({ texts: texts.map((text, n) => done.get(n) ?? text) });
});
