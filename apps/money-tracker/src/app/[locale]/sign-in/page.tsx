import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { fetchSignedInLocale } from '@supertool/app-shell/src/server-actions/session';
import { SignInScreen } from '@supertool/surfaces/src/auth/ui/SignInScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

const SignInPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  return <SignInScreen fetchLocaleAction={fetchSignedInLocale} />;
};

export default SignInPage;
