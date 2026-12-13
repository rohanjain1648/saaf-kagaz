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

/** Long enough for a phone to find its signal again. */
const RECONNECT_MS = 1_000;
/**
 * A connection can die without an error, so silence counts as a drop. The first
 * words may take a while, as the server tries several models. Later gaps are short.
 */
const FIRST_WORDS_MS = 60_000;
const NEXT_WORDS_MS = 20_000;

/**
 * Sends a request and reads the reply with `read`. Phones lose their connection,
 * before or during a reply, so a request that drops or goes silent is sent once more.
 */
async function post<T>(path: string, body: unknown, read: (response: Response) => Promise<T>, signal?: AbortSignal): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const silent = new AbortController();
    const watch = (limit: number) => setTimeout(() => silent.abort(), limit);
    let timer = watch(FIRST_WORDS_MS);
    const heard = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        clearTimeout(timer);
        timer = watch(NEXT_WORDS_MS);
        controller.enqueue(chunk);
      },
    });
    try {
      const response = await fetch(`/api/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, silent.signal]) : silent.signal,
      });
      if (!response.ok) {
        const reply = await response.json().catch(() => null);
        throw new ApiProblem(reply?.error ?? 'ai_down');
      }
      return await read(new Response(response.body?.pipeThrough(heard)));
    } catch (error) {
      if (signal?.aborted || error instanceof ApiProblem) throw error;
      if (attempt === 2) throw new ApiProblem('offline');
      await new Promise((resolve) => setTimeout(resolve, RECONNECT_MS));
    } finally {
      clearTimeout(timer);
    }
  }
}

const json = <T>(response: Response) => response.json() as Promise<T>;

/** What leaves the browser: text only, with personal identifiers hidden. */
const outgoing = (lines: DocLine[]) => lines.map(({ id, page, text }) => ({ id, page, text: hidePersonal(text) }));

export async function readPage(image: string, signal: AbortSignal): Promise<z.infer<typeof transcript>> {
  return post('read', { image }, json<z.infer<typeof transcript>>, signal);
}

/** Reads an explanation as it arrives. Null if the model broke off. */
async function readExplanation(
  response: Response,
  onPartial: (partial: DeepPartial<Explanation>) => void,
): Promise<Explanation | null> {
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
  const once = () =>
    post('explain', { lang, lines: outgoing(lines) }, (response) => readExplanation(response, onPartial), signal);
  const result = (await once()) ?? (await once());
  if (!result) throw new ApiProblem('ai_down');
  return result;
}

export async function translate(texts: string[], lang: LangCode, signal?: AbortSignal): Promise<string[]> {
  const unique = [...new Set(texts)];
  const { texts: translated } = await post('translate', { lang, texts: unique }, json<{ texts: string[] }>, signal);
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
  return post('ask', { lang, lines: outgoing(lines), question, history: history.slice(-6) }, json<AskReply>);
}

export async function compare(changes: Change[], lang: LangCode): Promise<Comparison> {
  const body = { lang, changes: changes.map(({ before, after }) => ({ before: hidePersonal(before), after: hidePersonal(after) })) };
  return post('compare', body, json<Comparison>);
}
