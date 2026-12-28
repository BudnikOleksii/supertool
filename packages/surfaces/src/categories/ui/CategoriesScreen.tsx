import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { CategoriesApi } from '@supertool/core/src/ports/backend-api';
import type { DeleteCategoryAction } from '@supertool/features/src/categories-manage/api/create-delete-category-action';
import { CategoryList } from '@supertool/features/src/categories-manage/ui/CategoryList';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Skeleton } from '@supertool/ui/src/skeleton/Skeleton';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CategoriesScreen.module.scss';

interface Props {
  categoriesApi: CategoriesApi;
  deleteCategoryAction: DeleteCategoryAction;
  locale: string;
}

const SKELETON_ROW_COUNT = 5;
const SKELETON_ROW_HEIGHT = 56;
const skeletonRowList = Array.from({ length: SKELETON_ROW_COUNT }, (_unused, index) => index);

const categoriesFallback = (
  <div className={styles.skeletonList}>
    {skeletonRowList.map((rowKey) => (
      <Skeleton key={rowKey} height={SKELETON_ROW_HEIGHT} />
    ))}
  </div>
);

export const CategoriesScreen: FC<Props> = ({ categoriesApi, deleteCategoryAction, locale }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.categoriesSurface}.list`);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <Typography variant="title-l" tag="h1">
            {translate('title')}
          </Typography>
          <Typography variant="body-m" className={styles.description}>
            {translate('description')}
          </Typography>
        </div>
        <Button component={Link} href={ROUTES.categoriesNew} size="sm">
          {translate('createButton')}
        </Button>
      </header>
      <Suspense fallback={categoriesFallback}>
        <CategoryList
          categoriesApi={categoriesApi}
          deleteAction={deleteCategoryAction}
          locale={locale}
        />
      </Suspense>
    </div>
  );
};
