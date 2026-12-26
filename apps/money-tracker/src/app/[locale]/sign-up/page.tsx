import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { SignUpScreen } from '@supertool/surfaces/src/auth/ui/SignUpScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

const SignUpPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  return <SignUpScreen />;
};

export default SignUpPage;
