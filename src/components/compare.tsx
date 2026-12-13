'use client';

import { useState } from 'react';
import { useI18n } from '@/i18n';
import type { UiKey } from '@/i18n/en';
import { compare } from '@/lib/api';
import { findChanges, type Change } from '@/lib/changes';
import { openFiles } from '@/lib/extract';
import type { Comparison } from '@/lib/schema';
import { rangeText, useViewer } from './source';
import { ACCEPT, Button, FileButton, Notice } from './ui';
import { errorKey } from './use-document';

type Explained = Change & { note?: Comparison['changes'][number] };

/** The most changes one request may carry. */
const MAX_CHANGES = 60;

const EFFECT = {
  better: { key: 'compare.better', style: 'bg-good text-white' },
  worse: { key: 'compare.worse', style: 'bg-risk text-white' },
  same: { key: 'compare.neutral', style: 'bg-wash text-soft' },
} as const;

/** Differences are found by comparing words; the AI only explains them. */
export function Compare({ onSample }: { onSample: (() => Promise<File[]>) | null }) {
  const { t, lang } = useI18n();
  const { doc } = useViewer();
  const [changes, setChanges] = useState<Explained[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);

  const run = async (getFiles: () => Promise<File[]>) => {
    setBusy(true);
    setError(null);
    setChanges(null);
    try {
      const other = await openFiles(await getFiles(), () => {}, new AbortController().signal);
      other.pages.forEach((page) => page.imageUrl && URL.revokeObjectURL(page.imageUrl));
      const found = findChanges(doc.lines, other.lines);
      const notes = found.length ? (await compare(found.slice(0, MAX_CHANGES), lang)).changes : [];
      setChanges(found.map((change, i) => ({ ...change, note: notes.find((note) => note.change === i + 1) })));
    } catch (problem) {
      setError(errorKey(problem));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="-mt-3 mb-5 max-w-[65ch] text-soft">{t('compare.body')}</p>
      {busy ? (
        <p role="status" className="animate-pulse text-soft">
          {t('compare.working')}
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <FileButton kind="plain" accept={ACCEPT} multiple onFiles={(files) => run(async () => files)}>
            {t('compare.add')}
          </FileButton>
          {onSample && (
            <Button kind="quiet" onClick={() => run(onSample)}>
              {t('compare.sample')}
            </Button>
          )}
        </div>
      )}
      {error && (
        <div className="mt-4">
          <Notice>{t(error)}</Notice>
        </div>
      )}
      {changes?.length === 0 && <p className="mt-5 font-medium">{t('compare.same')}</p>}
      {changes && changes.length > 0 && (
        <ol className="mt-7 space-y-8" aria-live="polite">
          {changes.map((change, i) => (
            <li key={i}>
              {change.note ? (
                <>
                  <p className={`w-fit rounded-sm px-2 text-base font-semibold ${EFFECT[change.note.effect].style}`}>
                    {t(EFFECT[change.note.effect].key)}
                  </p>
                  <h3 className="mt-2 text-xl font-bold">{change.note.title}</h3>
                  <p className="max-w-[65ch]">{change.note.why}</p>
                </>
              ) : (
                <p className="font-medium">{t('compare.unexplained')}</p>
              )}
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Version label={t('compare.before')} lines={change.beforeLines} text={change.before} />
                <Version label={t('compare.after')} lines={change.afterLines} text={change.after} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Version({ label, lines, text }: { label: string; lines: number[]; text: string }) {
  const { t } = useI18n();
  return (
    <div className="rounded-sm border-s-[3px] border-double border-margin bg-paper px-4 py-2.5 text-typed">
      <p className="text-base font-medium text-typed/75">
        {label}, {t(lines.length > 1 ? 'source.lines' : 'source.line', { n: rangeText(lines) })}
      </p>
      <p dir="auto" className="font-typed text-[1.05rem] leading-relaxed">
        … {text} …
      </p>
    </div>
  );
}
