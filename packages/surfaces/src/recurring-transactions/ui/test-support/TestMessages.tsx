import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

import { MESSAGES } from './messages';

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
