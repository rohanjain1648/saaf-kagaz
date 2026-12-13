import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { I18nProvider } from '@/i18n';
import { fontVariables } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: 'Saaf Kagaz: know what you are signing',
  description:
    'Add a rent agreement and read it in your own language, with every deadline, amount and risky term pointed out and traced to the line it comes from.',
};
export const viewport: Viewport = { themeColor: '#ffffff' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The language and direction change in the browser once the reader picks one.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
