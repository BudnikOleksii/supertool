import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadDiaryPage } from '@supertool/app-shell/src/page-loaders/load-diary-page';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { DiaryScreen } from '@supertool/surfaces/src/diary/ui/DiaryScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.diarySurface}.title`);

const DiaryPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  await loadDiaryPage({ locale });

  return <DiaryScreen />;
};

export default DiaryPage;
