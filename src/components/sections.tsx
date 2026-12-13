'use client';

/** The parts of a checked report. */
import { useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { toIcs } from '@/lib/calendar';
import { language } from '@/lib/languages';
import { norm } from '@/lib/norms';
import type { Deadline, Report } from '@/lib/report';
import { Source, Unconfirmed, useViewer } from './source';
import { Button } from './ui';
import { useSpeech } from './use-speech';

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t-2 border-rule py-10">
      <h2 id={`${id}-title`} className="mb-5 text-3xl font-bold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

type SummaryProps = { report: Report; simple: boolean; setSimple: (on: boolean) => void };

export function Summary({ report, simple, setSimple }: SummaryProps) {
  const { t, lang } = useI18n();
  const { current, noVoice, speak, stop } = useSpeech(lang);
  const sentences = simple && report.simple.length ? report.simple : report.summary;
  return (
    <section id="summary" aria-labelledby="summary-title" className="pb-10">
      <h1 id="summary-title" className="text-4xl font-extrabold tracking-tight [font-stretch:90%]">
        {report.title}
      </h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button onClick={() => (current === null ? speak(sentences.map((s) => s.text)) : stop())}>
          {t(current === null ? 'summary.listen' : 'summary.stop')}
        </Button>
        <label className="flex cursor-pointer items-center gap-2 py-2 font-semibold">
          <input
            type="checkbox"
            checked={simple}
            onChange={(event) => {
              stop();
              setSimple(event.target.checked);
            }}
            className="size-5 accent-stamp"
          />
          {t('summary.simple')}
        </label>
      </div>
      {noVoice && <p className="mt-3 text-base text-care">{t('summary.noVoice', { language: language(lang).name })}</p>}
      <div className={`mt-6 max-w-[60ch] ${simple ? 'space-y-5 text-2xl font-medium' : 'space-y-4 text-xl'}`}>
        {sentences.map((s, i) => (
          <div key={`${simple}-${i}`}>
            <span className={current === i ? 'highlighted' : ''}>{s.text}</span> <Source {...s} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function Warnings({ warnings }: { warnings: Report['warnings'] }) {
  const { t } = useI18n();
  if (warnings.length === 0) return <p className="text-soft">{t('warnings.none')}</p>;
  return (
    <ol className="space-y-10">
      {warnings.map((warning, i) => (
        <Warning key={i} warning={warning} />
      ))}
    </ol>
  );
}

function Warning({ warning: w }: { warning: Report['warnings'][number] }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const rule = norm(w.normId);
  const high = w.level === 'high';

  const copy = async () => {
    await navigator.clipboard.writeText(w.askFor);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <li>
      <p className={`w-fit rounded-sm px-2 text-base font-semibold ${high ? 'bg-risk text-white' : 'bg-care-wash text-care'}`}>
        {t(high ? 'warnings.high' : 'warnings.medium')}
      </p>
      <h3 className={`mt-2 text-2xl font-bold ${high ? 'text-risk' : ''}`}>{w.title}</h3>
      <p className="mt-1.5 max-w-[65ch]">{w.why}</p>
      <Source lines={w.lines} check={w.check} alwaysQuote />
      {rule && (
        <div className="mt-3 max-w-[65ch]">
          <p>
            <b className="font-semibold">{t('warnings.usual')}:</b> {t(`norm.${rule.id}`)}
          </p>
          <p className="text-base text-soft">
            <a href={rule.url} target="_blank" rel="noreferrer" className="underline underline-offset-4" lang="en" dir="ltr">
              {rule.source}
            </a>
            {rule.model && <>. {t('warnings.modelLaw')}</>}
          </p>
        </div>
      )}
      <p className="mt-3 max-w-[65ch]">
        <b className="font-semibold">{t('warnings.say')}:</b> {w.askFor}{' '}
        <button type="button" className="text-stamp underline underline-offset-4" onClick={copy}>
          {t(copied ? 'copied' : 'copy')}
        </button>
      </p>
    </li>
  );
}

export function Money({ money }: { money: Report['money'] }) {
  const { t } = useI18n();
  if (money.length === 0) return <p className="text-soft">{t('money.none')}</p>;
  return (
    <dl className="divide-y divide-rule border-y border-rule">
      {money.map((m, i) => (
        <div key={i} className="grid gap-x-6 gap-y-0.5 py-4 sm:grid-cols-[10rem_1fr]">
          <dt className="text-2xl font-bold tabular-nums">{m.amount}</dt>
          <dd>
            <b className="font-semibold">{m.label}</b>
            <div className="text-soft">
              {m.detail} <Source {...m} />
            </div>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Dates({ deadlines }: { deadlines: Deadline[] }) {
  const { t, lang } = useI18n();
  if (deadlines.length === 0) return <p className="text-soft">{t('dates.none')}</p>;

  // Western digits everywhere, so dates can be matched with the paper.
  const format = new Intl.DateTimeFormat(`${language(lang).speech}-u-nu-latn`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return (
    <ul className="divide-y divide-rule border-y border-rule">
      {deadlines.map((d, i) => (
        <li key={i} className="py-4">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1 basis-72">
              <h3 className="text-xl font-semibold">{d.label}</h3>
              <p>
                {d.when}
                {d.repeats !== 'none' && (
                  <span className="text-soft"> ({t(d.repeats === 'monthly' ? 'dates.monthly' : 'dates.yearly')})</span>
                )}
              </p>
            </div>
            {d.date && <CalendarButton deadline={d}>{format.format(new Date(`${d.date}T00:00:00Z`))}</CalendarButton>}
          </div>
          {d.ifMissed && (
            <p className="mt-1 max-w-[65ch]">
              <b className="font-semibold text-risk">{t('dates.missed')}:</b> {d.ifMissed}
            </p>
          )}
          {d.date && !d.dateWritten && <Unconfirmed>{t('dates.workedOut')}</Unconfirmed>}
          <div className="mt-1">
            <Source {...d} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function CalendarButton({ deadline: d, children }: { deadline: Deadline; children: ReactNode }) {
  const { t } = useI18n();
  const { doc } = useViewer();
  const save = () => {
    const quote = d.lines.map((id) => doc.lines.find((line) => line.id === id)?.text).join(' ');
    const details = [d.when, d.ifMissed && `${t('dates.missed')}: ${d.ifMissed}`, quote].filter(Boolean).join('\n\n');
    const file = new Blob([toIcs({ title: d.label, details, date: d.date!, repeats: d.repeats })], { type: 'text/calendar' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `${d.date}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };
  return (
    <div className="text-start sm:text-end">
      <p className="text-xl font-bold">{children}</p>
      <button type="button" onClick={save} className="text-stamp underline underline-offset-4">
        {t('dates.calendar')}
      </button>
    </div>
  );
}

export function Duties({ duties }: { duties: Report['duties'] }) {
  const { t } = useI18n();
  if (duties.length === 0) return <p className="text-soft">{t('duties.none')}</p>;
  return (
    <ul className="space-y-5">
      {duties.map((d, i) => (
        <li key={i} className="max-w-[65ch]">
          <span className="font-medium">{d.text}</span> <Source {...d} />
          {d.ifNot && (
            <p className="mt-0.5 text-soft">
              <b className="font-semibold text-risk">{t('duties.ifNot')}:</b> {d.ifNot}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

type StepsProps = { steps: Report['steps']; ticked: number[]; onTick: (step: number) => void };

export function Steps({ steps, ticked, onTick }: StepsProps) {
  const { t } = useI18n();
  return (
    <>
      <p aria-live="polite" className="-mt-3 mb-4 text-soft">
        {t('steps.done', { done: ticked.length, total: steps.length })}
      </p>
      <ol className="space-y-4">
        {steps.map((step, i) => {
          const done = ticked.includes(i);
          return (
            <li key={i} className="flex max-w-[65ch] gap-3">
              <input
                id={`step-${i}`}
                type="checkbox"
                checked={done}
                onChange={() => onTick(i)}
                className="mt-0.5 size-6 shrink-0 cursor-pointer accent-good"
              />
              <div className="min-w-0">
                <label htmlFor={`step-${i}`} className={`cursor-pointer ${done ? 'text-soft line-through' : 'font-medium'}`}>
                  {step.text}
                </label>{' '}
                {step.by && <span className="text-soft">({step.by})</span>} <Source {...step} />
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function Leftovers({ items }: { items: Report['leftovers'] }) {
  const { t } = useI18n();
  const { show } = useViewer();
  if (items.length === 0) return null;
  return (
    <div className="mt-8">
      <h3 className="text-xl font-semibold">{t('leftovers.title')}</h3>
      <p className="text-soft">{t('leftovers.body')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <button
            key={`${item.line}-${item.text}`}
            type="button"
            onClick={() => show([item.line])}
            className="rounded-sm bg-paper px-2.5 py-1 font-typed text-typed hover:bg-paper-deep"
          >
            {item.text}{' '}
            <span className="font-sans text-base text-typed/75">{t('source.line', { n: item.line })}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
