/** Shared checks for every API route: size, shape, rate and error replies. */
import type { z } from 'zod';
import { NoModelError } from './models';

export type ApiError = 'too_many' | 'bad_request' | 'too_long' | 'ai_down';

const STATUS: Record<ApiError, number> = { too_many: 429, bad_request: 400, too_long: 413, ai_down: 503 };

export const fail = (error: ApiError) => Response.json({ error }, { status: STATUS[error] });

/**
 * Counts requests per visitor in this server's memory. Each instance counts on
 * its own, so this slows down misuse rather than stopping it. The spending cap
 * on the AI account is the hard limit.
 */
const WINDOW_MS = 10 * 60_000;
const hits = new Map<string, number[]>();

export function allow(visitor: string, limit: number, now = Date.now()): boolean {
  const recent = (hits.get(visitor) ?? []).filter((t) => now - t < WINDOW_MS);
  const ok = recent.length < limit;
  if (ok) recent.push(now);
  hits.set(visitor, recent);
  if (hits.size > 5_000) {
    for (const [key, times] of hits) if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
  }
  return ok;
}

export function route<S extends z.ZodType>(
  name: string,
  limit: number,
  schema: S,
  handle: (body: z.infer<S>, request: Request) => Promise<Response>,
) {
  return async (request: Request): Promise<Response> => {
    const visitor = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
    if (!allow(`${name}:${visitor}`, limit)) return fail('too_many');

    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const tooLong = parsed.error.issues.some((issue) => issue.code === 'too_big' || issue.message === 'Document is too long');
      return fail(tooLong ? 'too_long' : 'bad_request');
    }
    try {
      return await handle(parsed.data, request);
    } catch (error) {
      if (!(error instanceof NoModelError)) console.error(`[api] ${name}:`, (error as Error)?.name);
      return fail('ai_down');
    }
  };
}
