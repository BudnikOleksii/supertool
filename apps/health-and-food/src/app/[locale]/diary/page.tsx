import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadDiaryPage } from '@supertool/app-shell/src/page-loaders/load-diary-page';
import {
  deleteEntry,
  recordDish,
  recordFood,
  recordNewDish,
  setDailyLimit,
  updateEntry,
} from '@supertool/app-shell/src/server-actions/diary-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { DiaryScreen } from '@supertool/surfaces/src/diary/ui/DiaryScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.diarySurface}.title`);

const DiaryPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { foodDiaryApi, dishesApi, date } = await loadDiaryPage({
    locale,
    searchParams: await props.searchParams,
  });

  return (
    <DiaryScreen
      foodDiaryApi={foodDiaryApi}
      dishesApi={dishesApi}
      date={date}
      locale={locale}
      recordFoodAction={recordFood}
      recordDishAction={recordDish}
      recordNewDishAction={recordNewDish}
      setDailyLimitAction={setDailyLimit}
      updateEntryAction={updateEntry}
      deleteEntryAction={deleteEntry}
    />
  );
};

export default DiaryPage;
