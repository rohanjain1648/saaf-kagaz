'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { kept } from '@/lib/storage';
import { Landing } from './landing';
import { ReportView } from './report-view';
import { Button, Notice } from './ui';
import { useDocument } from './use-document';

const sampleFiles = (names: string[]): Promise<File[]> =>
  Promise.all(
    names.map(async (name) => {
      const blob = await (await fetch(`/samples/${name}`)).blob();
      return new File([blob], name, { type: blob.type });
    }),
  );

export function App() {
  const { t } = useI18n();
  const state = useDocument();
  const [fromSample, setFromSample] = useState(false);
  const [canResume, setCanResume] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    if (state.phase === 'idle') setCanResume(kept() !== null);
    else setDeleted(false);
    window.scrollTo(0, 0);
  }, [state.phase]);

  if (state.phase === 'reading') return <Reading state={state} />;

  if (state.phase !== 'idle' && state.doc) {
    const deleteAll = () => {
      state.deleteAll();
      setDeleted(true);
    };
    return (
      <ReportView
        state={{ ...state, deleteAll }}
        doc={state.doc}
        sampleDraft={fromSample ? () => sampleFiles(['rent-agreement-second-draft.pdf']) : null}
      />
    );
  }

  const open = (files: File[], sample: boolean) => {
    setFromSample(sample);
    void state.open(files);
  };

  return (
    <>
      {state.error && (
        <div className="px-5 py-4 sm:px-10">
          <Notice>{t(state.error)}</Notice>
        </div>
      )}
      {deleted && (
        <p role="status" className="bg-good px-5 py-3 font-medium text-white sm:px-10">
          {t('keep.deleted')}
        </p>
      )}
      <Landing
        onFiles={(files) => open(files, false)}
        onSample={async (names) => open(await sampleFiles(names), true)}
        onResume={canResume ? state.resume : null}
      />
    </>
  );
}

function Reading({ state }: { state: ReturnType<typeof useDocument> }) {
  const { t } = useI18n();
  const { progress } = state;
  const reading = progress && progress.done < progress.total;
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-6 text-typed">
      <div className="w-full max-w-md text-center">
        <p role="status" className="text-3xl font-bold">
          {reading ? t('busy.reading', { done: progress.done + 1, total: progress.total }) : t('busy.opening')}
        </p>
        <progress
          value={progress?.done ?? 0}
          max={progress?.total ?? 1}
          aria-label={t('busy.opening')}
          className="mt-5 h-2 w-full accent-stamp"
        />
        <Button className="mt-6" onClick={state.close}>
          {t('busy.stop')}
        </Button>
      </div>
    </main>
  );
}
