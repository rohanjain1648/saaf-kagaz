'use client';

/** Everything that happens to one document, from opening it to deleting it. */
import type { DeepPartial } from 'ai';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import type { UiKey } from '@/i18n/en';
import { ApiProblem, explain, translate } from '@/lib/api';
import { FileError, openFiles, type Progress } from '@/lib/extract';
import type { LangCode } from '@/lib/languages';
import { buildReport, mapProse, proseOf, type Report } from '@/lib/report';
import type { Explanation } from '@/lib/schema';
import { forget, keep, kept } from '@/lib/storage';
import type { Doc } from '@/lib/types';

export type Phase = 'idle' | 'reading' | 'explaining' | 'ready';

export function errorKey(error: unknown): UiKey {
  if (error instanceof FileError || error instanceof ApiProblem) return `error.${error.reason}`;
  console.error(error);
  return 'error.bad_file';
}

export function useDocument() {
  const { lang } = useI18n();
  const [phase, setPhase] = useState<Phase>('idle');
  const [doc, setDoc] = useState<Doc | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [partial, setPartial] = useState<DeepPartial<Explanation> | null>(null);
  const [reports, setReports] = useState<Partial<Record<LangCode, Report>>>({});
  const [base, setBase] = useState<LangCode>('en');
  const [ticked, setTicked] = useState<number[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<UiKey | null>(null);
  const [translating, setTranslating] = useState(false);
  const running = useRef<AbortController | null>(null);

  const start = () => {
    running.current?.abort();
    running.current = new AbortController();
    setError(null);
    return running.current.signal;
  };

  const explainDoc = useCallback(async (target: Doc, language: LangCode, signal: AbortSignal) => {
    setPhase('explaining');
    setPartial(null);
    try {
      const raw = await explain(target.lines, language, setPartial, signal);
      if (signal.aborted) return;
      setBase(language);
      setReports({ [language]: buildReport(raw, target.lines) });
      setPhase('ready');
    } catch (problem) {
      if (!signal.aborted) setError(errorKey(problem));
    }
  }, []);

  const open = useCallback(
    async (files: File[]) => {
      const signal = start();
      setPhase('reading');
      setProgress(null);
      setReports({});
      setTicked([]);
      setSaved(false);
      try {
        const opened = await openFiles(files, setProgress, signal);
        if (signal.aborted) return;
        setDoc(opened);
        await explainDoc(opened, lang, signal);
      } catch (problem) {
        if (signal.aborted) return;
        setError(errorKey(problem));
        setPhase('idle');
      }
    },
    [explainDoc, lang],
  );

  const retry = useCallback(() => {
    if (doc) void explainDoc(doc, lang, start());
  }, [doc, explainDoc, lang]);

  // Changing language translates the checked report instead of asking again, so
  // the facts stay the same in every language.
  const report = reports[lang];
  const source = reports[base];
  useEffect(() => {
    if (phase !== 'ready' || report || !source) return;
    const controller = new AbortController();
    setTranslating(true);
    setError(null);
    translate(proseOf(source), lang, controller.signal)
      .then((texts) => {
        let i = 0;
        setReports((all) => ({ ...all, [lang]: mapProse(source, () => texts[i++]) }));
      })
      .catch((problem) => {
        if (!controller.signal.aborted) setError(errorKey(problem));
      })
      .finally(() => {
        if (!controller.signal.aborted) setTranslating(false);
      });
    return () => {
      controller.abort();
      setTranslating(false);
    };
  }, [phase, report, source, lang]);

  useEffect(() => {
    if (saved && doc && phase === 'ready' && !keep({ doc, reports, base, ticked })) setSaved(false);
  }, [saved, doc, reports, base, ticked, phase]);

  const close = useCallback(() => {
    running.current?.abort();
    doc?.pages.forEach((page) => page.imageUrl && URL.revokeObjectURL(page.imageUrl));
    setDoc(null);
    setReports({});
    setPartial(null);
    setTicked([]);
    setSaved(false);
    setError(null);
    setPhase('idle');
  }, [doc]);

  const resume = useCallback(() => {
    const value = kept();
    if (!value) return;
    setDoc(value.doc);
    setReports(value.reports);
    setBase(value.base);
    setTicked(value.ticked);
    setSaved(true);
    setError(null);
    setPhase('ready');
  }, []);

  return {
    phase,
    doc,
    progress,
    partial,
    error,
    translating,
    ticked,
    saved,
    /** The report in the chosen language, or the first one while that is prepared. */
    report: report ?? source ?? null,
    open,
    retry,
    close,
    resume,
    tick: (step: number) => setTicked((all) => (all.includes(step) ? all.filter((s) => s !== step) : [...all, step])),
    setSaved: (on: boolean) => {
      if (!on) forget();
      setSaved(on);
    },
    deleteAll: () => {
      forget();
      close();
    },
  };
}

export type DocumentState = ReturnType<typeof useDocument>;
