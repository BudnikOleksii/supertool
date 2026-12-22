'use client';

import type { FC } from 'react';

import { fetchSignedInLocale } from '@supertool/app-shell/src/server-actions/session';
import { checkIsLocaleCode, DEFAULT_LOCALE } from '@supertool/config/src/i18n/locales';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { SignInForm } from '@supertool/widgets/src/components/sign-in-form/SignInForm';

interface Props {
  submitLabel: string;
}

const handleSignInSuccess = async (): Promise<void> => {
  try {
    const locale = await fetchSignedInLocale();
    const targetLocale = locale !== null && checkIsLocaleCode(locale) ? locale : DEFAULT_LOCALE;
    const target = targetLocale === DEFAULT_LOCALE ? ROUTES.home : `/${targetLocale}`;

    globalThis.location.assign(target);
  } catch {
    globalThis.location.assign(ROUTES.home);
  }
};

export const SignInFormSection: FC<Props> = ({ submitLabel }) => (
  <SignInForm submitLabel={submitLabel} onSuccess={handleSignInSuccess} />
);
