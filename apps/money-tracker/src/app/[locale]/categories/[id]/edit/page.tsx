import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { updateCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { CategoryForm } from '@supertool/features/src/categories-manage/ui/CategoryForm';
import { Link, redirect } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { ReadFailureAlert } from '../../../../../components/read-failure-alert/ReadFailureAlert';
import { resolveOnboardedProfile } from '../../../../../utils/resolve-onboarded-profile';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string; id: string }>;
}

const EditCategoryPage: FC<Props> = async (props) => {
  const { locale, id } = await props.params;

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const { backendApi } = await getServerPorts();
  const [translate, categoryListResult] = await Promise.all([
    getTranslations(I18N_NAMESPACE.categoriesPage),
    fetchCategoryList(backendApi.categories, locale),
  ]);

  const categoryList =
    categoryListResult.status === 'success' ? categoryListResult.categoryList : null;
  const category = categoryList?.find((candidate) => candidate.id === id);

  if (categoryList !== null && !category) {
    return redirect({ href: ROUTES.categories, locale });
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Link href={ROUTES.categories} className={styles.back}>
          {translate('form.backToCategories')}
        </Link>
        <Typography variant="title-l" tag="h1">
          {translate('form.editTitle')}
        </Typography>
      </div>
      {categoryList === null || !category ? (
        <ReadFailureAlert message={translate('errors.UNKNOWN')} />
      ) : (
        <CategoryForm
          updateAction={updateCategory}
          category={category}
          categoryList={categoryList}
        />
      )}
    </div>
  );
};

export default EditCategoryPage;
