import { z } from 'zod';
import type { LangCode } from '@/lib/languages';
import { translateRequest } from '@/lib/schema';
import { sameNumbers } from '@/lib/verify';
import { route } from '@/server/guard';
import { runObject } from '@/server/models';
import { translateInstructions } from '@/server/prompts';

export const maxDuration = 300;

const translated = z.object({ texts: z.array(z.object({ n: z.number().int(), text: z.string() })) });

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
 * can't change the facts. Texts whose numbers don't survive are tried once more
 * and then left as they were.
 */
export const POST = route('translate', 40, translateRequest, async ({ lang, texts }, request) => {
  const wanted = new Map(texts.map((text, n) => [n, text] as const).filter(([, text]) => text.trim()));
  const done = await translate(lang, wanted, request.signal);

  const missing = new Map([...wanted].filter(([n]) => !done.has(n)));
  if (missing.size > 0) {
    const retry = await translate(lang, missing, request.signal).catch(() => new Map<number, string>());
    for (const [n, text] of retry) done.set(n, text);
  }
  return Response.json({ texts: texts.map((text, n) => done.get(n) ?? text) });
});
