'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import type { DocPage } from '@/lib/types';
import { useViewer } from './source';

/** The reader's document, with the lines behind the last opened statement marked. */
export function DocumentPane({ onClose }: { onClose?: () => void }) {
  const { t } = useI18n();
  const { doc, marked } = useViewer();
  const [view, setView] = useState<'text' | 'picture'>('text');
  const scroller = useRef<HTMLDivElement>(null);
  const hasPictures = doc.pages.some((page) => page.imageUrl);
  const shown = hasPictures ? view : 'text';

  useEffect(() => {
    const box = scroller.current;
    const target = box?.querySelector('[data-marked]');
    if (!box || !target) return;
    const offset = target.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTo({ top: box.scrollTop + offset - box.clientHeight * 0.3, behavior: 'smooth' });
  }, [marked, shown]);

  return (
    <section aria-label={t('doc.title')} className="flex h-full min-h-0 flex-col bg-paper text-typed">
      <header className="flex items-center gap-3 border-b border-paper-deep px-5 py-3">
        <h2 className="min-w-0 flex-1 truncate font-semibold" title={doc.name}>
          {t('doc.title')}
        </h2>
        {hasPictures && (
          <div role="group" className="flex rounded-md border-2 border-typed/60">
            {(['text', 'picture'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={shown === choice}
                onClick={() => setView(choice)}
                className="px-3 py-1 text-base font-semibold aria-pressed:bg-typed aria-pressed:text-white"
              >
                {t(choice === 'text' ? 'doc.text' : 'doc.picture')}
              </button>
            ))}
          </div>
        )}
        {onClose && (
          <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 font-semibold underline underline-offset-4">
            {t('doc.close')}
          </button>
        )}
      </header>
      <div ref={scroller} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {doc.pages.map((page) => (
          <div key={page.number} className="border-b border-paper-deep last:border-0">
            <p className="px-5 pt-5 text-base font-semibold text-typed/75">{t('doc.page', { n: page.number })}</p>
            {page.source === 'vision' && (
              <p className="mx-5 mt-2 rounded-sm bg-care-wash px-3 py-2 text-base text-care">
                {t(page.hardToRead ? 'doc.hardToRead' : 'doc.copied')}
              </p>
            )}
            {shown === 'text' ? <PageText page={page} /> : <PagePicture page={page} />}
          </div>
        ))}
      </div>
    </section>
  );
}

function PageText({ page }: { page: DocPage }) {
  const { doc, marked } = useViewer();
  return (
    <ol className="py-4 pe-4 font-typed text-base leading-relaxed lg:text-[0.95rem]" dir="ltr">
      {doc.lines
        .filter((line) => line.page === page.number)
        .map((line) => {
          const isMarked = marked.includes(line.id);
          return (
            <li key={line.id} data-marked={isMarked || undefined} className="flex">
              {/* The ruled margin of legal paper, used to number the lines. */}
              <span aria-hidden className="w-11 shrink-0 border-e-2 border-margin/50 pe-2 text-end font-sans text-[0.95rem] text-typed/65 select-none">
                {line.id}
              </span>
              <span dir="auto" className="min-w-0 flex-1 ps-3 break-words">
                {isMarked ? <mark className="highlighted bg-transparent text-typed">{line.text}</mark> : line.text}
              </span>
            </li>
          );
        })}
    </ol>
  );
}

function PagePicture({ page }: { page: DocPage }) {
  const { doc, marked } = useViewer();
  if (!page.imageUrl) return null;
  const boxes = doc.lines.filter((line) => line.page === page.number && line.box && marked.includes(line.id));
  return (
    <div className="relative m-5" dir="ltr">
      {/* Object URLs made on this device; the image optimiser can't see them. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={page.imageUrl} alt="" className="w-full" />
      {boxes.map(({ id, box }) => (
        <span
          key={id}
          data-marked
          className="absolute bg-mark mix-blend-multiply"
          style={{ left: `${box!.x * 100}%`, top: `${box!.y * 100}%`, width: `${box!.w * 100}%`, height: `${box!.h * 100}%` }}
        />
      ))}
    </div>
  );
}
