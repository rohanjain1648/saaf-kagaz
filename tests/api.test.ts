import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiProblem, ask, explain } from '@/lib/api';

const lines = [{ id: 1, page: 1, text: 'Rent is Rs. 5,000.' }];
const answer = { found: true, answer: [{ text: 'The rent is ₹5,000.', lines: [1], check: 'confirmed' }], askThem: null };

/** A reply whose connection breaks after the first part. */
const dropped = (start: string) =>
  new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(start));
        setTimeout(() => controller.error(new TypeError('terminated')), 5);
      },
    }),
  );

const replies = (...list: (() => Response)[]) => {
  const fetch = vi.fn(async () => list[Math.min(fetch.mock.calls.length, list.length) - 1]());
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const noConnection = () => {
  throw new TypeError('fetch failed');
};

afterEach(() => vi.unstubAllGlobals());

describe('a weak connection', () => {
  it('asks again when the request never arrives', async () => {
    const fetch = replies(noConnection, () => Response.json(answer));
    expect(await ask(lines, 'en', 'Rent?', [])).toEqual(answer);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('asks again when a reply breaks off', async () => {
    const fetch = replies(() => dropped('{"found":tr'), () => Response.json(answer));
    expect(await ask(lines, 'en', 'Rent?', [])).toEqual(answer);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('blames the connection, not the file, when an explanation keeps breaking off', async () => {
    replies(() => dropped('{"title":"Rent'));
    await expect(explain(lines, 'en', () => {}, new AbortController().signal)).rejects.toMatchObject({ reason: 'offline' });
  });

  it('does not repeat a request the server has refused', async () => {
    const fetch = replies(() => Response.json({ error: 'too_many' }, { status: 429 }));
    await expect(ask(lines, 'en', 'Rent?', [])).rejects.toEqual(new ApiProblem('too_many'));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('stops when the reader stops', async () => {
    const stop = new AbortController();
    const fetch = replies(() => {
      stop.abort();
      throw new DOMException('Aborted', 'AbortError');
    });
    await expect(explain(lines, 'en', () => {}, stop.signal)).rejects.toThrow('Aborted');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
