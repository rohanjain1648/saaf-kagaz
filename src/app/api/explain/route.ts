import { explainRequest, explanation } from '@/lib/schema';
import { route } from '@/server/guard';
import { runStream } from '@/server/models';
import { explainInstructions, numberedDocument } from '@/server/prompts';

export const maxDuration = 180;

/** Streams the explanation as JSON. The browser checks it once it is complete. */
export const POST = route('explain', 20, explainRequest, async ({ lang, lines }, request) => {
  const stream = await runStream({
    task: 'explain',
    schema: explanation,
    instructions: explainInstructions(lang),
    messages: [{ role: 'user', content: `${numberedDocument(lines)}\n\nExplain this document to me.` }],
    signal: request.signal,
  });
  return new Response(stream, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
  });
});
