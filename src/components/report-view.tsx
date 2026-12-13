'use client';

import { useMemo, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import type { Doc } from '@/lib/types';
import { Ask } from './ask';
import { Compare } from './compare';
import { DocumentPane } from './document-pane';
import { Dates, Duties, Leftovers, Money, Section, Steps, Summary, Warnings } from './sections';
import { ViewerProvider } from './source';
import { Button, LanguageSelect, Notice } from './ui';
import type { DocumentState } from './use-document';

const SECTIONS = ['summary', 'warnings', 'money', 'dates', 'duties', 'steps', 'ask', 'compare'] as const;

type Props = { state: DocumentState; doc: Doc; sampleDraft: (() => Promise<File[]>) | null };

/** Our explanation on the left, the reader's document on the right. */
export function ReportView({ state, doc, sampleDraft }: Props) {
  const { t, lang, setLang } = useI18n();
  const [marked, setMarked] = useState<number[]>([]);
  const [simple, setSimple] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const viewer = useMemo(() => ({ doc, marked, show: setMarked }), [doc, marked]);
  const { report } = state;

  return (
    <ViewerProvider value={viewer}>
      <div className="lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="relative scroll-pt-32 lg:overflow-y-auto">
          <header className="sticky top-0 z-10 border-b border-rule bg-white">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-3 sm:px-8">
              <button
                type="button"
                onClick={state.close}
                title={t('keep.new')}
                className="text-lg font-extrabold tracking-tight text-stamp"
              >
                Saaf Kagaz
              </button>
              <div className="flex items-center gap-3">
                <Button className="lg:hidden" onClick={() => sheet.current?.showModal()}>
                  {t('nav.document')}
                </Button>
                <LanguageSelect value={lang} onChange={setLang} disabled={!report && !state.error} />
              </div>
            </div>
            <nav className="flex min-h-3 gap-5 overflow-x-auto px-5 pt-2 [scrollbar-width:none] sm:px-8">
              {report &&
                SECTIONS.map((id) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    className="shrink-0 border-b-3 border-transparent pb-2 font-medium text-soft hover:border-stamp hover:text-ink"
                  >
                    {t(`nav.${id}`)}
                  </a>
                ))}
            </nav>
          </header>

          <main className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
            {state.error && (
              <div className="mb-6">
                <Notice action={!report && <Button onClick={state.retry}>{t('tryAgain')}</Button>}>{t(state.error)}</Notice>
              </div>
            )}
            {state.translating && (
              <p role="status" className="mb-6 w-fit animate-pulse rounded-sm bg-wash px-3 py-1 font-medium text-stamp-deep">
                {t('busy.translating')}
              </p>
            )}

            {report ? (
              <div className={state.translating ? 'opacity-60' : ''}>
                <Summary report={report} simple={simple} setSimple={setSimple} />
                <Section id="warnings" title={t('warnings.title')}>
                  <Warnings warnings={report.warnings} />
                </Section>
                <Section id="money" title={t('money.title')}>
                  <Money money={report.money} />
                </Section>
                <Section id="dates" title={t('dates.title')}>
                  <Dates deadlines={report.deadlines} />
                  <Leftovers items={report.leftovers} />
                </Section>
                <Section id="duties" title={t('duties.title')}>
                  <Duties duties={report.duties} />
                </Section>
                <Section id="steps" title={t('steps.title')}>
                  <Steps steps={report.steps} ticked={state.ticked} onTick={state.tick} />
                </Section>
                <Section id="ask" title={t('ask.title')}>
                  <Ask isRental={report.isRental} />
                </Section>
                <Section id="compare" title={t('compare.title')}>
                  <Compare onSample={sampleDraft} />
                </Section>
              </div>
            ) : (
              !state.error && <Waiting partial={state.partial} />
            )}

            <footer className="mt-4 border-t-2 border-rule pt-8">
              <div className="rounded-md bg-wash p-5">
                <h2 className="text-xl font-bold">{t('advice.title')}</h2>
                <p className="mt-1">{t('advice.body')}</p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 pb-6">
                {report && (
                  <label className="flex cursor-pointer items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={state.saved}
                      onChange={(event) => state.setSaved(event.target.checked)}
                      className="size-5 accent-stamp"
                    />
                    {t(state.saved ? 'keep.saved' : 'keep.save')}
                  </label>
                )}
                <Button kind="quiet" onClick={state.close}>
                  {t('keep.new')}
                </Button>
                <button type="button" onClick={state.deleteAll} className="font-semibold text-risk underline underline-offset-4">
                  {t('keep.delete')}
                </button>
              </div>
            </footer>
          </main>
        </div>

        <aside className="hidden min-h-0 lg:block">
          <DocumentPane />
        </aside>
        <dialog ref={sheet} className="m-0 h-dvh max-h-none w-full max-w-none backdrop:bg-ink/50 lg:hidden">
          <DocumentPane onClose={() => sheet.current?.close()} />
        </dialog>
      </div>
    </ViewerProvider>
  );
}

/** Shows sentences as they are written, before they have been checked. */
function Waiting({ partial }: { partial: DocumentState['partial'] }) {
  const { t } = useI18n();
  return (
    <div>
      <p role="status" className="animate-pulse text-xl font-semibold text-stamp-deep">
        {t('busy.explaining')}
      </p>
      <p className="mt-1 text-soft">{t('busy.checking')}</p>
      {partial?.title && <h1 className="mt-8 text-4xl font-extrabold tracking-tight [font-stretch:90%]">{partial.title}</h1>}
      <div className="mt-6 max-w-[60ch] space-y-4 text-xl">
        {partial?.summary?.map((s, i) => s?.text && <p key={i}>{s.text}</p>)}
      </div>
    </div>
  );
}
