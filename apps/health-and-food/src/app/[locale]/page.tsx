import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { openDiary } from '@supertool/app-shell/src/page-loaders/open-diary';

interface Props {
  params: Promise<{ locale: string }>;
}

const StartPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  return openDiary({ locale });
};

export default StartPage;
