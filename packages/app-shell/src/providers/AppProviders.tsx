import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';
import { ThemeProvider } from 'next-themes';

import { PortsProvider } from './PortsProvider';

export const AppProviders: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider>
    <ThemeProvider attribute="data-theme" defaultTheme="system" enableSystem>
      <PortsProvider>{children}</PortsProvider>
    </ThemeProvider>
  </NextIntlClientProvider>
);
