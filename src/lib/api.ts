/** Browser side of the API routes. */
import { parsePartialJson, type DeepPartial } from 'ai';
import type { z } from 'zod';
import type { Change } from './changes';
import type { LangCode } from './languages';
import { hidePersonal } from './privacy';
import { latestReply } from './stream';
import { explanation, type Comparison, type Explanation, type transcript } from './schema';
import type { Check, DocLine } from './types';

export type ApiFailure = 'too_many' | 'bad_request' | 'too_long' | 'ai_down' | 'offline';
export class ApiProblem extends Error {
  constructor(readonly reason: ApiFailure) {
    super(reason);
  }
}

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiProblem('offline');
  }
  if (!response.ok) {
    const reply = await response.json().catch(() => null);
    throw new ApiProblem(reply?.error ?? 'ai_down');
  }
  return response;
}

/** What leaves the browser: text only, with personal identifiers hidden. */
const outgoing = (lines: DocLine[]) => lines.map(({ id, page, text }) => ({ id, page, text: hidePersonal(text) }));

export async function readPage(image: string, signal: AbortSignal): Promise<z.infer<typeof transcript>> {
  return (await post('read', { image }, signal)).json();
}

async function explainOnce(
  lines: DocLine[],
  lang: LangCode,
  onPartial: (partial: DeepPartial<Explanation>) => void,
  signal: AbortSignal,
): Promise<Explanation | null> {
  const response = await post('explain', { lang, lines: outgoing(lines) }, signal);
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  let shown = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const before = text.length;
    text = latestReply(text + value);
    if (text.length < before) shown = 0; // another model took over
    // Parsing the whole text on every chunk would be slow on a cheap phone.
    if (text.length - shown > 120) {
      shown = text.length;
      const { value: partial } = await parsePartialJson(text);
      if (partial) onPartial(partial as DeepPartial<Explanation>);
    }
  }
  const { value: full, state } = await parsePartialJson(text);
  if (state !== 'successful-parse') return null; // cut short
  const result = explanation.safeParse(full);
  return result.success ? result.data : null;
}

/** Streams an explanation. Starts again once if the model breaks off half way. */
export async function explain(
  lines: DocLine[],
  lang: LangCode,
  onPartial: (partial: DeepPartial<Explanation>) => void,
  signal: AbortSignal,
): Promise<Explanation> {
  const result =
    (await explainOnce(lines, lang, onPartial, signal)) ?? (await explainOnce(lines, lang, onPartial, signal));
  if (!result) throw new ApiProblem('ai_down');
  return result;
}

export async function translate(texts: string[], lang: LangCode, signal?: AbortSignal): Promise<string[]> {
  const unique = [...new Set(texts)];
  const response = await post('translate', { lang, texts: unique }, signal);
  const { texts: translated } = (await response.json()) as { texts: string[] };
  const byText = new Map(unique.map((text, i) => [text, translated[i]]));
  return texts.map((text) => byText.get(text) ?? text);
}

export type AskReply = {
  found: boolean;
  answer: { text: string; lines: number[]; check: Check }[];
  askThem: string | null;
};

export async function ask(
  lines: DocLine[],
  lang: LangCode,
  question: string,
  history: { question: string; answer: string }[],
): Promise<AskReply> {
  return (await post('ask', { lang, lines: outgoing(lines), question, history: history.slice(-6) })).json();
}

export async function compare(changes: Change[], lang: LangCode): Promise<Comparison> {
  const body = { lang, changes: changes.map(({ before, after }) => ({ before: hidePersonal(before), after: hidePersonal(after) })) };
  return (await post('compare', body)).json();
}
