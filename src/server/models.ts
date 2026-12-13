/**
 * Runs a prompt against a list of models and moves on when one fails.
 *
 * On Vercel the AI Gateway signs in with the project's own identity, so no key is
 * needed. A Gemini key works too, alone or as a backup.
 */
import { google } from '@ai-sdk/google';
import { generateText, Output, streamText, type LanguageModel, type ModelMessage } from 'ai';
import type { z } from 'zod';

export type Task = 'read' | 'explain' | 'ask' | 'translate' | 'compare';

const GATEWAY: Record<Task, string[]> = {
  read: ['google/gemini-3.8-flash', 'anthropic/claude-sonnet-5.5'],
  explain: ['anthropic/claude-sonnet-5.5', 'google/gemini-3.8-flash'],
  ask: ['anthropic/claude-sonnet-5.5', 'google/gemini-3.8-flash'],
  translate: ['google/gemini-3.8-flash', 'anthropic/claude-sonnet-5.5'],
  compare: ['anthropic/claude-sonnet-5.5', 'google/gemini-3.8-flash'],
};
const GEMINI = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

export class NoModelError extends Error {}

type Candidate = { name: string; model: LanguageModel };

export function candidates(task: Task, env: Record<string, string | undefined> = process.env): Candidate[] {
  const list: Candidate[] = [];
  const onGateway = Boolean(env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN || env.VERCEL);
  if (onGateway) for (const name of GATEWAY[task]) list.push({ name, model: name });
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    for (const name of GEMINI) list.push({ name: `google-direct/${name}`, model: google(name) });
  }
  return list;
}

type Job<S extends z.ZodType> = {
  task: Task;
  schema: S;
  instructions: string;
  messages: ModelMessage[];
  signal?: AbortSignal;
};

/** Logs which model failed and why, never the document. */
function logFailure(task: Task, name: string, error: unknown) {
  const status = (error as { statusCode?: number })?.statusCode ?? '';
  console.error(`[ai] ${task} failed on ${name}:`, (error as Error)?.name, status);
}

const settings = { temperature: 0, reasoning: 'minimal', maxRetries: 1 } as const;

export async function runObject<S extends z.ZodType>(job: Job<S>): Promise<z.infer<S>> {
  for (const { name, model } of candidates(job.task)) {
    try {
      const result = await generateText({
        ...settings,
        model,
        instructions: job.instructions,
        messages: job.messages,
        output: Output.object({ schema: job.schema }),
        abortSignal: job.signal,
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
    const result = streamText({
      ...settings,
      model,
      instructions: job.instructions,
      messages: job.messages,
      output: Output.object({ schema: job.schema }),
      abortSignal: job.signal,
      onError: () => {}, // handled below
    });
    const parts = result.stream[Symbol.asyncIterator]();

    const nextText = async (): Promise<string | null> => {
      for (;;) {
        const { value, done } = await parts.next();
        if (done) return null;
        if (value.type === 'error') throw value.error;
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
