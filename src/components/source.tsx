'use client';

/** Links between an explanation and the lines of the document behind it. */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import type { Check, Doc, DocLine } from '@/lib/types';

type Viewer = { doc: Doc; marked: number[]; show: (lines: number[]) => void };
const ViewerContext = createContext<Viewer | null>(null);
export const ViewerProvider = ViewerContext.Provider;
export function useViewer() {
  const viewer = useContext(ViewerContext);
  if (!viewer) throw new Error('useViewer needs ViewerProvider');
  return viewer;
}

/** [4, 5, 6, 9] -> [[4, 5, 6], [9]] */
export function runsOf(ids: number[]): number[][] {
  const runs: number[][] = [];
  for (const id of ids) {
    const run = runs.at(-1);
    if (run && id === run.at(-1)! + 1) run.push(id);
    else runs.push([id]);
  }
  return runs;
}

export const rangeText = (ids: number[]) =>
  runsOf(ids).map((run) => (run.length > 1 ? `${run[0]}–${run.at(-1)}` : `${run[0]}`)).join(', ');

/** The document's own words, looked up by line number and never typed by the AI. */
export function Quote({ lines }: { lines: number[] }) {
  const { doc, show } = useViewer();
  const { t } = useI18n();
  const byId = new Map<number, DocLine>(doc.lines.map((line) => [line.id, line]));
  return (
    <div className="mt-2 space-y-2">
      {runsOf(lines).map((run) => (
        <button
          key={run[0]}
          type="button"
          title={t('source.show')}
          onClick={() => show(lines)}
          className="block w-full rounded-sm border-s-[3px] border-double border-margin bg-paper px-4 py-2.5 text-start hover:bg-paper-deep/70"
        >
          <span dir="auto" className="block font-typed text-[1.05rem] leading-relaxed text-typed">
            {run.map((id) => byId.get(id)?.text).join(' ')}
          </span>
          <span className="mt-0.5 block text-base font-medium text-typed/75">
            {t(run.length > 1 ? 'source.lines' : 'source.line', { n: rangeText(run) })}
          </span>
        </button>
      ))}
    </div>
  );
}

type SourceProps = { lines: number[]; check: Check; /** Skip the tag and print the quote. */ alwaysQuote?: boolean };

/** A statement's small "Line 12" tag. Opens the quote, and marks it in the document. */
export function Source({ lines, check, alwaysQuote = false }: SourceProps) {
  const { t } = useI18n();
  const { show } = useViewer();
  const [open, setOpen] = useState(false);
  const toggle = () => {
    setOpen(!open);
    if (!open) show(lines);
  };
  return (
    <>
      {lines.length > 0 && !alwaysQuote && (
        <button
          type="button"
          aria-expanded={open}
          title={t('source.show')}
          onClick={toggle}
          className="inline-block rounded-sm bg-paper px-2 align-baseline text-base leading-normal font-medium whitespace-nowrap text-typed hover:bg-paper-deep"
        >
          {t(lines.length > 1 ? 'source.lines' : 'source.line', { n: rangeText(lines) })}
        </button>
      )}
      {check === 'unconfirmed' && <Unconfirmed>{t('source.unconfirmed')}</Unconfirmed>}
      {(open || alwaysQuote) && lines.length > 0 && <Quote lines={lines} />}
    </>
  );
}

export function Unconfirmed({ children }: { children: ReactNode }) {
  return <span className="mt-1 block w-fit rounded-sm bg-care-wash px-2 text-base font-medium text-care">{children}</span>;
}
