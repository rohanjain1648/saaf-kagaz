/**
 * Runs a prompt against a list of models and moves on when one fails or stalls.
 *
 * Gemini with the project's own key comes first. Its free plan counts requests per
 * model, so each extra model also adds capacity. The Vercel AI Gateway, which signs
 * in with the project's identity, is the last resort.
 */
import { google } from '@ai-sdk/google';
import { generateText, Output, streamText, type LanguageModel, type ModelMessage } from 'ai';
import type { z } from 'zod';

export type Task = 'read' | 'explain' | 'ask' | 'translate' | 'compare';

/** Chosen by running scripts/eval.ts; see the README for the numbers. */
const GEMINI: Record<'careful' | 'quick', string[]> = {
  careful: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite'],
  quick: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'],
};
const GATEWAY = ['google/gemini-3.8-flash', 'anthropic/claude-sonnet-5.5'];
const NEEDS: Record<Task, keyof typeof GEMINI> = {
  explain: 'careful',
  ask: 'careful',
  compare: 'careful',
  read: 'quick',
  translate: 'quick',
};

/** Give up on a model that shows nothing for this long, and try the next. */
const PATIENCE_MS = 25_000;

export class NoModelError extends Error {}

type Candidate = { name: string; model: LanguageModel };

export function candidates(task: Task, env: Record<string, string | undefined> = process.env): Candidate[] {
  const list: Candidate[] = [];
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    for (const name of GEMINI[NEEDS[task]]) list.push({ name, model: google(name) });
  }
  if (env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN || env.VERCEL) {
    for (const name of GATEWAY) list.push({ name: `gateway:${name}`, model: name });
  }
  return list;
}

type Job<S extends z.ZodType> = {
  task: Task;
  schema: S;
  instructions: string;
  messages: ModelMessage[];
  signal?: AbortSignal;
  /** How long one model may take, for jobs that answer in one piece. */
  patience?: number;
};

const withTimeout = (signal: AbortSignal | undefined, ms: number) =>
  AbortSignal.any([AbortSignal.timeout(ms), ...(signal ? [signal] : [])]);

/** Logs which model failed and why, never the document. */
function logFailure(task: Task, name: string, error: unknown) {
  const status = (error as { statusCode?: number })?.statusCode ?? '';
  console.error(`[ai] ${task} failed on ${name}:`, (error as Error)?.name, status);
}

const settings = { temperature: 0, reasoning: 'minimal', maxRetries: 0 } as const;

globalThis.AI_SDK_LOG_WARNINGS = false;

export async function runObject<S extends z.ZodType>(job: Job<S>): Promise<z.infer<S>> {
  for (const { name, model } of candidates(job.task)) {
    try {
      const result = await generateText({
        ...settings,
        model,
        instructions: job.instructions,
        messages: job.messages,
        output: Output.object({ schema: job.schema }),
        abortSignal: withTimeout(job.signal, job.patience ?? PATIENCE_MS),
      });
      return result.output as z.infer<S>;
    } catch (error) {
      if (job.signal?.aborted) throw error;
      logFailure(job.task, name, error);
    }
  }
  throw new NoModelError();
}

/** Ends the stream when the model breaks off, so the browser knows to retry. */
export const BROKEN_STREAM = '\u0000broken';

/**
 * Streams the JSON text of an object. Waits for the first characters before
 * returning, so a model that fails at the start can still be replaced.
 */
export async function runStream<S extends z.ZodType>(job: Job<S>): Promise<ReadableStream<Uint8Array>> {
  for (const { name, model } of candidates(job.task)) {
    const slow = new AbortController();
    const timer = setTimeout(() => slow.abort(new Error('too slow to start')), PATIENCE_MS);
    const result = streamText({
      ...settings,
      model,
      instructions: job.instructions,
      messages: job.messages,
      output: Output.object({ schema: job.schema }),
      abortSignal: AbortSignal.any([slow.signal, ...(job.signal ? [job.signal] : [])]),
      onError: () => {}, // handled below
    });
    const parts = result.stream[Symbol.asyncIterator]();

    const nextText = async (): Promise<string | null> => {
      for (;;) {
        const { value, done } = await parts.next();
        if (done) return null;
        if (value.type === 'error') throw value.error;
        if (value.type === 'abort') throw new Error('stopped');
        if (value.type === 'text-delta' && value.text) return value.text;
      }
    };

    let first: string | null;
    try {
      first = await nextText();
      if (first === null) throw new Error('empty response');
    } catch (error) {
      if (job.signal?.aborted) throw error;
      logFailure(job.task, name, error);
      continue;
    } finally {
      clearTimeout(timer);
    }

    const encoder = new TextEncoder();
    let pending: string | null = first;
    return new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const text = pending ?? (await nextText());
          pending = null;
          if (text === null) controller.close();
          else controller.enqueue(encoder.encode(text));
        } catch (error) {
          logFailure(job.task, name, error);
          controller.enqueue(encoder.encode(BROKEN_STREAM));
          controller.close();
        }
      },
      async cancel() {
        await parts.return?.();
      },
    });
  }
  throw new NoModelError();
}
