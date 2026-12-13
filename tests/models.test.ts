import { simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { latestReply } from '@/lib/stream';
import { NoModelError, runStream } from '@/server/models';

vi.spyOn(console, 'error').mockImplementation(() => {});

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};
const finish = { type: 'finish' as const, finishReason: { unified: 'stop' as const, raw: undefined }, usage };
const busy = () => Object.assign(new Error('high demand'), { statusCode: 503 });
const usedUp = () => Object.assign(new Error('quota'), { statusCode: 429 });

/** A model that says each text in turn; an Error breaks the reply at that point. */
function model(name: string, ...parts: (string | Error)[]) {
  const doStream = vi.fn(async () => {
    if (parts[0] instanceof Error) throw parts[0];
    const chunks = [
      { type: 'text-start' as const, id: '1' },
      ...parts.map((part) =>
        typeof part === 'string' ? { type: 'text-delta' as const, id: '1', delta: part } : { type: 'error' as const, error: part },
      ),
      ...(parts.some((part) => part instanceof Error) ? [] : [{ type: 'text-end' as const, id: '1' }, finish]),
    ];
    return { stream: simulateReadableStream({ chunks, initialDelayInMs: null, chunkDelayInMs: null }) };
  });
  return { name, model: new MockLanguageModelV4({ doStream }), doStream };
}

const job = { task: 'explain' as const, schema: z.object({ ok: z.boolean() }), instructions: '', messages: [{ role: 'user' as const, content: 'x' }] };
const read = async (stream: ReadableStream<Uint8Array>) => latestReply(await new Response(stream).text());

describe('runStream', () => {
  it('moves on when the first model is busy', async () => {
    expect(await read(await runStream(job, [model('a', busy()), model('b', '{"ok":', 'true}')]))).toBe('{"ok":true}');
  });
  it('starts again with the next model when one breaks off half way', async () => {
    const stream = await runStream(job, [model('a', '{"ok":fal', busy()), model('b', '{"ok":true}')]);
    expect(await read(stream)).toBe('{"ok":true}');
  });
  it('gives a busy model a second chance, but not one whose quota is used up', async () => {
    const a = model('a', busy());
    const b = model('b', usedUp());
    await expect(runStream(job, [a, b])).rejects.toBeInstanceOf(NoModelError);
    expect(a.doStream).toHaveBeenCalledTimes(2);
    expect(b.doStream).toHaveBeenCalledTimes(1);
  });
  it('leaves an empty reply when every model breaks off', async () => {
    expect(await read(await runStream(job, [model('a', '{"ok"', usedUp())]))).toBe('');
  });
});
