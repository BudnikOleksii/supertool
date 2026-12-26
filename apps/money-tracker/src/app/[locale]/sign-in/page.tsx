import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { fetchSignedInLocale } from '@supertool/app-shell/src/server-actions/session';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { SignInScreen } from '@supertool/surfaces/src/auth/ui/SignInScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.authSurface}.signIn.title`);

const SignInPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  return <SignInScreen fetchLocaleAction={fetchSignedInLocale} />;
};

export default SignInPage;
