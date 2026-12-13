import { compareRequest, comparison } from '@/lib/schema';
import { route } from '@/server/guard';
import { runObject } from '@/server/models';
import { compareInstructions } from '@/server/prompts';

export const maxDuration = 300;

/** Explains differences that the browser has already found by comparing words. */
export const POST = route('compare', 20, compareRequest, async ({ lang, changes }, request) => {
  const clean = (text: string) => text.replace(/[<>]/g, ' ') || '(nothing)';
  const list = changes
    .map((c, i) => `<change number="${i + 1}">\nfirst version: ${clean(c.before)}\nsecond version: ${clean(c.after)}\n</change>`)
    .join('\n');
  const result = await runObject({
    task: 'compare',
    schema: comparison,
    instructions: compareInstructions(lang),
    messages: [{ role: 'user', content: `<document>\n${list}\n</document>\n\nWhat changed, and is it good or bad for me?` }],
    signal: request.signal,
  });
  return Response.json(result);
});
