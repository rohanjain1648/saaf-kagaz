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
import { RESTART } from '@/lib/stream';

export type Task = 'read' | 'explain' | 'ask' | 'translate' | 'compare';

/**
 * Chosen by running scripts/eval.ts. The larger models allow only about 20 free
 * requests a day each, so the lite models go first: told to judge every clause in
 * turn, they find the same risky terms.
 */
const GEMINI = {
  careful: ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen', 'gemini-3-flash-preview', 'gemma-4-31b-it'],
  quick: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemma-4-31b-it', 'gemini-2.5-flash', 'gemini-4-hydrogen'],
};
const GATEWAY = ['google/gemini-3.8-flash', 'anthropic/claude-sonnet-5.5'];
const NEEDS: Record<Task, keyof typeof GEMINI> = {
  explain: 'careful',
  compare: 'careful',
  ask: 'quick',
  read: 'quick',
  translate: 'quick',
};

/** Give up on a model that shows nothing for this long, and try the next. */
const PATIENCE_MS = 25_000;

export class NoModelError extends Error {}

type Candidate = { name: string; model: LanguageModel; /** Gemma rejects the reasoning setting. */ reasoning?: 'minimal' };

export function candidates(task: Task, env: Record<string, string | undefined> = process.env): Candidate[] {
  const list: Candidate[] = [];
  if (env.GOOGLE_GENERATIVE_AI_API_KEY) {
    for (const name of GEMINI[NEEDS[task]]) {
      list.push({ name, model: google(name), reasoning: name.startsWith('gemini') ? 'minimal' : undefined });
    }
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

const settings = { temperature: 0, maxRetries: 0 } as const;

globalThis.AI_SDK_LOG_WARNINGS = false;

const anySignal = (...signals: (AbortSignal | undefined)[]) =>
  AbortSignal.any(signals.filter((signal) => signal !== undefined));

/** Overload passes in seconds. A used-up quota or a bad key does not. */
function mayRecover(error: unknown): boolean {
  const status = (error as { statusCode?: number })?.statusCode;
  return status === undefined || status >= 500;
}

/**
 * Calls `attempt` with each model until one succeeds. Models that were only busy
 * get a second chance after the others have been tried.
 */
async function firstThatWorks<T>(
  task: Task,
  models: Candidate[],
  signal: AbortSignal | undefined,
  attempt: (candidate: Candidate) => Promise<T>,
): Promise<T> {
  let round = models;
  for (const pause of [0, 2_000]) {
    if (round.length === 0) break;
    if (pause) await new Promise((resolve) => setTimeout(resolve, pause));
    const busy: Candidate[] = [];
    for (const candidate of round) {
      try {
        return await attempt(candidate);
      } catch (error) {
        if (signal?.aborted) throw error;
        // The name and status only, never the document.
        console.error(`[ai] ${task} failed on ${candidate.name}:`, (error as Error)?.name, (error as { statusCode?: number })?.statusCode ?? '');
        if (mayRecover(error)) busy.push(candidate);
      }
    }
    round = busy;
  }
  throw new NoModelError();
}

export function runObject<S extends z.ZodType>(job: Job<S>, models = candidates(job.task)): Promise<z.infer<S>> {
  return firstThatWorks(job.task, models, job.signal, async ({ model, reasoning }) => {
    const result = await generateText({
      ...settings,
      model,
      reasoning,
      instructions: job.instructions,
      messages: job.messages,
      output: Output.object({ schema: job.schema }),
      abortSignal: anySignal(job.signal, AbortSignal.timeout(job.patience ?? PATIENCE_MS)),
    });
    return result.output as z.infer<S>;
  });
}

/**
 * Streams the JSON text of an object. If a model breaks off half way, RESTART is
 * sent and the next model begins again; the browser drops what came before it.
 */
export function runStream<S extends z.ZodType>(job: Job<S>, models = candidates(job.task)): Promise<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder();
  const closed = new AbortController();
  const signal = anySignal(job.signal, closed.signal);

  return new Promise((resolve, reject) => {
    let output: ReadableStreamDefaultController<Uint8Array> | null = null;
    const send = (text: string) => {
      if (!output) {
        // Answer only once there is something to say, so that a total failure
        // can still be reported as an error.
        const stream = new ReadableStream<Uint8Array>({
          start: (controller) => void (output = controller),
          cancel: () => closed.abort(),
        });
        resolve(stream);
      }
      output!.enqueue(encoder.encode(text));
    };

    firstThatWorks(job.task, models, signal, async ({ model, reasoning }) => {
      if (output) send(RESTART);
      const stalled = new AbortController();
      const watch = () => setTimeout(() => stalled.abort(), PATIENCE_MS);
      let timer = watch();
      try {
        const result = streamText({
          ...settings,
          model,
          reasoning,
          instructions: job.instructions,
          messages: job.messages,
          output: Output.object({ schema: job.schema }),
          abortSignal: anySignal(signal, stalled.signal),
          onError: () => {}, // thrown below instead
        });
        let length = 0;
        for await (const part of result.stream) {
          if (part.type === 'error') throw part.error;
          if (part.type === 'abort') throw new Error('stalled');
          if (part.type !== 'text-delta' || !part.text) continue;
          clearTimeout(timer);
          timer = watch();
          length += part.text.length;
          send(part.text);
        }
        if (length === 0) throw new Error('empty reply');
        if ((await result.finishReason) !== 'stop') throw new Error('cut short');
      } finally {
        clearTimeout(timer);
      }
    }).then(
      () => output!.close(),
      (error) => {
        if (!output) return reject(error);
        if (signal.aborted) return;
        send(RESTART); // nothing follows, so the browser sees an empty reply
        output.close();
      },
    );
  });
}
