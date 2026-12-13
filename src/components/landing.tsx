'use client';

import { useState } from 'react';
import { useI18n } from '@/i18n';
import { LANGUAGES } from '@/lib/languages';
import { ACCEPT, Button, FileButton } from './ui';

type Props = {
  onFiles: (files: File[]) => void;
  onSample: (names: string[]) => void;
  onResume: (() => void) | null;
};

export function Landing({ onFiles, onSample, onResume }: Props) {
  const { t, lang, setLang } = useI18n();
  const [over, setOver] = useState(false);

  return (
    <div
      className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = [...event.dataTransfer.files];
        if (files.length) onFiles(files);
      }}
    >
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-14 lg:py-10">
        <p className="text-xl font-extrabold tracking-tight text-stamp">Saaf Kagaz</p>

        <div className="my-auto max-w-xl py-8">
          <h1 className="text-[2.6rem] font-extrabold tracking-tight [font-stretch:88%] sm:text-6xl">{t('hero.title')}</h1>
          <p className="mt-4 text-xl text-soft">{t('hero.body')}</p>

          <fieldset className="mt-8">
            <legend className="font-semibold">{t('hero.language')}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {LANGUAGES.map((l) => (
                <label
                  key={l.code}
                  lang={l.code}
                  className="cursor-pointer rounded-md border-2 border-rule px-3 py-1.5 font-medium hover:border-stamp has-checked:border-stamp has-checked:bg-stamp has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-stamp"
                >
                  <input
                    type="radio"
                    name="language"
                    className="sr-only"
                    checked={lang === l.code}
                    onChange={() => setLang(l.code)}
                  />
                  {l.name}
                </label>
              ))}
            </div>
          </fieldset>

          <div className={`mt-8 rounded-lg border-2 border-dashed p-5 ${over ? 'border-stamp bg-wash' : 'border-rule'}`}>
            <div className="flex flex-wrap items-center gap-3">
              <FileButton kind="main" accept={ACCEPT} multiple onFiles={onFiles}>
                {t('add.files')}
              </FileButton>
              <span className="pointer-coarse:hidden text-soft">{t('add.drop')}</span>
              <span className="hidden pointer-coarse:inline-flex">
                <FileButton kind="plain" accept="image/*" capture onFiles={onFiles}>
                  {t('add.camera')}
                </FileButton>
              </span>
            </div>
            <p className="mt-3 text-base text-soft">{t('add.limit')}</p>
            <p className="mt-1 text-base text-soft">{t('add.privacy')}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
            <Button kind="quiet" onClick={() => onSample(['rent-agreement.pdf'])}>
              {t('add.sample')}
            </Button>
            <Button kind="quiet" onClick={() => onSample(['rent-agreement-photo-1.jpg', 'rent-agreement-photo-2.jpg'])}>
              {t('add.samplePhoto')}
            </Button>
            {onResume && (
              <Button kind="quiet" onClick={onResume}>
                {t('keep.resume')}
              </Button>
            )}
          </div>
        </div>

        <p className="max-w-xl text-base text-soft">
          {t('hero.other')} {t('advice.short')}
        </p>
      </div>

      <Specimen />
    </div>
  );
}

/** The product in one picture: a real clause, and what it means in the chosen language. */
function Specimen() {
  const { t, lang } = useI18n();
  return (
    <aside className="relative flex flex-col justify-center overflow-hidden bg-paper px-5 py-12 sm:px-10 lg:px-14">
      <div aria-hidden className="absolute inset-y-0 start-10 hidden w-1 border-x border-margin/50 sm:block lg:start-16" />
      <figure className="relative sm:ps-10 lg:ps-12">
        <figcaption className="font-semibold text-typed/75">{t('hero.theirWords')}</figcaption>
        <blockquote lang="en" dir="ltr" className="mt-3 max-w-xl font-typed text-xl leading-[1.85] text-typed sm:text-2xl sm:leading-[1.85]">
          <b>7. Lock-in period.</b> Neither vacating nor termination by the LESSEE shall be permitted during the first six
          (6) months.{' '}
          <span className="highlighted pen-stroke">
            If the LESSEE vacates during the lock-in period for any reason whatsoever, the entire security deposit shall
            stand forfeited to the LESSOR.
          </span>
        </blockquote>
        <div className="after-pen relative mt-10 max-w-lg rounded-sm bg-white p-6 shadow-[0_18px_40px_-18px_rgb(22_40_26/0.45)]">
          <p className="font-semibold text-soft">{t('hero.yourWords')}</p>
          <p key={lang} aria-live="polite" className="mt-2 text-2xl leading-snug font-semibold in-[[lang=ur]]:leading-loose">
            {t('hero.example')}
          </p>
        </div>
      </figure>
    </aside>
  );
}
