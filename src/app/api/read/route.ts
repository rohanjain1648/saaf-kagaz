import { readRequest, transcript } from '@/lib/schema';
import { route } from '@/server/guard';
import { runObject } from '@/server/models';
import { readInstructions } from '@/server/prompts';

export const maxDuration = 300;

/** Copies the text of one photographed or scanned page. */
export const POST = route('read', 60, readRequest, async ({ image }, request) => {
  const [header, data] = image.split(',');
  const result = await runObject({
    task: 'read',
    patience: 40_000,
    schema: transcript,
    instructions: readInstructions,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'file', mediaType: header.slice(5, header.indexOf(';')), data },
          { type: 'text', text: 'Copy this page.' },
        ],
      },
    ],
    signal: request.signal,
  });
  return Response.json(result);
});
