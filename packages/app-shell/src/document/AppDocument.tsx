import type { FC, PropsWithChildren } from 'react';

import { Montserrat } from 'next/font/google';

import '@supertool/ui/src/styles/index.scss';

import { AppProviders } from '../providers/AppProviders';
import styles from './AppDocument.module.scss';

const montserrat = Montserrat({
  subsets: ['latin', 'cyrillic'],
  variable: '--default-font-family',
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

interface Props extends PropsWithChildren {
  locale: string;
}

export const AppDocument: FC<Props> = ({ locale, children }) => (
  <html lang={locale} suppressHydrationWarning>
    <body className={montserrat.variable}>
      <div className={styles.root}>
        <AppProviders>{children}</AppProviders>
      </div>
    </body>
  </html>
);
