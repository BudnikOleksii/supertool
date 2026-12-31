import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadWeekPage } from '@supertool/app-shell/src/page-loaders/load-week-page';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { WeekScreen } from '@supertool/surfaces/src/week/ui/WeekScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.weekSurface}.title`);

const WeekPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { foodDiaryApi, date } = await loadWeekPage({
    locale,
    searchParams: await props.searchParams,
  });

  return <WeekScreen foodDiaryApi={foodDiaryApi} date={date} locale={locale} />;
};

export default WeekPage;
