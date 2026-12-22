import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Skeleton } from '@supertool/ui/src/skeleton/Skeleton';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';
import { CategoryListServer } from './components/category-list-server/CategoryListServer';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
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

const CategoriesPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.categoriesPage);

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
        <CategoryListServer locale={locale} failureMessage={translate('errors.UNKNOWN')} />
      </Suspense>
    </div>
  );
};

export default CategoriesPage;
