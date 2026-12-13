/**
 * Makes src/i18n/*.json from src/i18n/en.ts. Only missing or changed strings are
 * sent, through the same checked translation the app uses.
 *
 *   npm run dev              (in another terminal)
 *   npm run translate-ui
 */
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { en } from '../src/i18n/en';
import { LANGUAGES } from '../src/lib/languages';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const HASHES = 'scripts/translate-ui.lock.json';
const hash = (text: string) => createHash('sha1').update(text).digest('hex').slice(0, 10);
const readJson = async (path: string) => JSON.parse(await readFile(path, 'utf8').catch(() => '{}')) as Record<string, string>;

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

async function main() {
  const before = await readJson(HASHES);
  let complete = true;
  for (const { code } of LANGUAGES) {
    if (code === 'en') continue;
    const path = `src/i18n/${code}.json`;
    const have = await readJson(path);
    const todo = Object.entries(en).filter(([key, text]) => !have[key] || before[key] !== hash(text));
    if (todo.length) {
      const response = await fetch(`${BASE}/api/translate`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lang: code, texts: todo.map(([, text]) => text) }),
      });
      if (!response.ok) throw new Error(`${code}: ${response.status}`);
      const { texts } = (await response.json()) as { texts: string[] };
      todo.forEach(([key, text], i) => {
        // A lost {placeholder} would break the sentence, so leave it in English.
        if (texts[i] !== text && placeholders(texts[i]) === placeholders(text)) have[key] = texts[i];
        else {
          complete = false;
          console.warn(`${code}: ${key} was not translated`);
        }
      });
    }
    const ordered = Object.fromEntries(Object.keys(en).filter((k) => have[k]).map((k) => [k, have[k]]));
    await writeFile(path, `${JSON.stringify(ordered, null, 2)}\n`);
    console.log(`${code}: ${todo.length} sent, ${Object.keys(ordered).length} of ${Object.keys(en).length} done`);
  }
  if (complete) {
    const hashes = Object.fromEntries(Object.entries(en).map(([key, text]) => [key, hash(text)]));
    await writeFile(HASHES, `${JSON.stringify(hashes, null, 2)}\n`);
  }
}

void main();
