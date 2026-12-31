import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { SignUpScreen } from '@supertool/surfaces/src/auth/ui/SignUpScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.authSurface}.signUp.title`);

const SignUpPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  return <SignUpScreen successPath={ROUTES.onboarding} />;
};

export default SignUpPage;
