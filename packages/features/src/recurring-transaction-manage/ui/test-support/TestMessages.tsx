import type { FC, PropsWithChildren } from 'react';

import { NextIntlClientProvider } from 'next-intl';

const MESSAGES = {
  recurringTransactionManage: {
    actions: { pause: 'Pause', resume: 'Resume', delete: 'Delete' },
    dialog: {
      title: 'Delete the rule?',
      description: '{amount}, repeats {interval}. Created transactions stay.',
      confirm: 'Yes, delete',
      cancel: 'Cancel',
    },
    errors: {
      NOT_FOUND: 'It no longer exists.',
      CONFLICT: 'It is already finished.',
      UNKNOWN: 'Something went wrong.',
    },
  },
  session: { expired: 'The session is over. <link>Sign in</link> again.' },
};

export const TestMessages: FC<PropsWithChildren> = ({ children }) => (
  <NextIntlClientProvider locale="en" messages={MESSAGES}>
    {children}
  </NextIntlClientProvider>
);
