import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { preparePageMetadata } from '@supertool/app-shell/src/document/prepare-page-metadata';
import { loadDishesPage } from '@supertool/app-shell/src/page-loaders/load-dishes-page';
import {
  createDish,
  deleteDish,
  updateDish,
} from '@supertool/app-shell/src/server-actions/dishes-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { DishesScreen } from '@supertool/surfaces/src/dishes/ui/DishesScreen';

interface Props {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export const generateMetadata = preparePageMetadata(`${I18N_NAMESPACE.dishesSurface}.title`);

const DishesPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { dishesApi, place } = await loadDishesPage({
    locale,
    searchParams: await props.searchParams,
  });

  return (
    <DishesScreen
      dishesApi={dishesApi}
      place={place}
      locale={locale}
      createDishAction={createDish}
      updateDishAction={updateDish}
      deleteDishAction={deleteDish}
    />
  );
};

export default DishesPage;
