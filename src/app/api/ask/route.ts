import { answer, askRequest } from '@/lib/schema';
import { checkAll, indexLines } from '@/lib/verify';
import { route } from '@/server/guard';
import { runObject } from '@/server/models';
import { askInstructions, numberedDocument } from '@/server/prompts';

export const maxDuration = 60;

/** Answers a question from the document, or says that the document doesn't. */
export const POST = route('ask', 60, askRequest, async ({ lang, lines, question, history }, request) => {
  const result = await runObject({
    task: 'ask',
    schema: answer,
    instructions: askInstructions(lang),
    messages: [
      { role: 'user', content: numberedDocument(lines) },
      { role: 'assistant', content: 'I have read it. What would you like to know?' },
      ...history.flatMap((turn) => [
        { role: 'user' as const, content: turn.question },
        { role: 'assistant' as const, content: turn.answer },
      ]),
      { role: 'user', content: question },
    ],
    signal: request.signal,
  });

  // No source, no answer: a sentence whose lines don't exist is not shown.
  const sentences = checkAll(indexLines(lines), result.answer, () => []).filter((s) => s.lines.length > 0);
  if (!result.found || sentences.length === 0) {
    return Response.json({ found: false, answer: [], askThem: result.askThem });
  }
  return Response.json({ found: true, answer: sentences.map(({ text, lines }) => ({ text, lines })), askThem: null });
});
