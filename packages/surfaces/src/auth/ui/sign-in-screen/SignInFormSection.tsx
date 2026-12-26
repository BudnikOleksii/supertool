'use client';

import type { FC } from 'react';

import { checkIsLocaleCode, DEFAULT_LOCALE } from '@supertool/config/src/i18n/locales';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { SignInForm } from '@supertool/features/src/auth/ui/SignInForm';

export type FetchLocaleAction = () => Promise<string | null>;

interface Props {
  submitLabel: string;
  fetchLocaleAction: FetchLocaleAction;
}

const openHomePage = async (fetchLocaleAction: FetchLocaleAction): Promise<void> => {
  try {
    const locale = await fetchLocaleAction();
    const targetLocale = locale !== null && checkIsLocaleCode(locale) ? locale : DEFAULT_LOCALE;
    const target = targetLocale === DEFAULT_LOCALE ? ROUTES.home : `/${targetLocale}`;

    globalThis.location.assign(target);
  } catch {
    globalThis.location.assign(ROUTES.home);
  }
};

export const SignInFormSection: FC<Props> = ({ submitLabel, fetchLocaleAction }) => {
  const handleSuccess = async (): Promise<void> => {
    await openHomePage(fetchLocaleAction);
  };

  return <SignInForm submitLabel={submitLabel} onSuccess={handleSuccess} />;
};
