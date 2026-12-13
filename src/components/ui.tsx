'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { LANGUAGES, type LangCode } from '@/lib/languages';

const BUTTON = {
  main: 'bg-stamp text-white hover:bg-stamp-deep px-5 py-3 text-lg font-semibold',
  plain: 'border-2 border-stamp text-stamp-deep hover:bg-wash px-4 py-2 font-semibold',
  quiet: 'text-stamp underline decoration-1 underline-offset-4 hover:decoration-2 py-1',
};
export const buttonClass = (kind: keyof typeof BUTTON) => `inline-flex items-center justify-center gap-2 rounded-md text-start ${BUTTON[kind]}`;

export function Button({
  kind = 'plain',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof BUTTON }) {
  return <button type="button" className={`${buttonClass(kind)} ${className}`} {...props} />;
}

/** A button that opens the file picker. Kept as a label so phones handle it natively. */
export function FileButton({
  kind,
  accept,
  capture,
  multiple,
  onFiles,
  children,
}: {
  kind: keyof typeof BUTTON;
  accept: string;
  capture?: boolean;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  children: ReactNode;
}) {
  return (
    <label
      data-button
      className={`${buttonClass(kind)} has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-stamp`}
    >
      <input
        type="file"
        className="sr-only"
        accept={accept}
        multiple={multiple}
        capture={capture ? 'environment' : undefined}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ''; // so the same file can be chosen again
          if (files.length) onFiles(files);
        }}
      />
      {children}
    </label>
  );
}

export const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp';

export function LanguageSelect({ value, onChange, disabled }: { value: LangCode; onChange: (lang: LangCode) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <select
      aria-label={t('language')}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as LangCode)}
      className="h-11 rounded-md border-2 border-rule bg-white px-2 font-semibold hover:border-stamp"
    >
      {LANGUAGES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.name}
        </option>
      ))}
    </select>
  );
}

export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-risk-wash px-4 py-3 text-risk">
      <p className="min-w-0 flex-1 basis-64">{children}</p>
      {action}
    </div>
  );
}
