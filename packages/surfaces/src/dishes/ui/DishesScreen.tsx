import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishesApi } from '@supertool/core/src/ports/backend-api';
import type { CreateDishAction } from '@supertool/features/src/dishes-manage/api/create-create-dish-action';
import type { DeleteDishAction } from '@supertool/features/src/dishes-manage/api/create-delete-dish-action';
import type { UpdateDishAction } from '@supertool/features/src/dishes-manage/api/create-update-dish-action';
import type { DishListPlace } from '@supertool/features/src/dishes-manage/model/parse-dishes-search-params';
import { AddDishButton } from '@supertool/features/src/dishes-manage/ui/AddDishButton';
import { DishFormProvider } from '@supertool/features/src/dishes-manage/ui/DishFormProvider';
import { DishList } from '@supertool/features/src/dishes-manage/ui/DishList';
import { DishListSkeleton } from '@supertool/features/src/dishes-manage/ui/DishListSkeleton';
import { DishSavedNotice } from '@supertool/features/src/dishes-manage/ui/DishSavedNotice';
import { DishSearch } from '@supertool/features/src/dishes-manage/ui/DishSearch';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './DishesScreen.module.scss';

interface Props {
  dishesApi: DishesApi;
  place: DishListPlace;
  locale: string;
  createDishAction: CreateDishAction;
  updateDishAction: UpdateDishAction;
  deleteDishAction: DeleteDishAction;
}

const listFallback = <DishListSkeleton />;

export const DishesScreen: FC<Props> = ({
  dishesApi,
  place,
  locale,
  createDishAction,
  updateDishAction,
  deleteDishAction,
}) => {
  const translate = useTranslations(I18N_NAMESPACE.dishesSurface);

  return (
    <section className={styles.container}>
      <DishFormProvider
        createAction={createDishAction}
        updateAction={updateDishAction}
        place={place}
      >
        <header className={styles.header}>
          <Typography variant="title-l" tag="h1">
            {translate('title')}
          </Typography>
          <AddDishButton />
        </header>
        <DishSearch search={place.search} />
        <DishSavedNotice />
        <Suspense key={`${place.page}-${place.search ?? ''}`} fallback={listFallback}>
          <DishList
            dishesApi={dishesApi}
            place={place}
            locale={locale}
            deleteAction={deleteDishAction}
          />
        </Suspense>
      </DishFormProvider>
    </section>
  );
};
