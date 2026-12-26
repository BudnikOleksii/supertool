import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { createCategory } from '@supertool/app-shell/src/server-actions/categories-manage';
import { fetchCategoryList } from '@supertool/entities/src/category/api/fetch-category-list';
import { CategoryNewScreen } from '@supertool/surfaces/src/categories/ui/CategoryNewScreen';

import { resolveOnboardedProfile } from '../../../../utils/resolve-onboarded-profile';

interface Props {
  params: Promise<{ locale: string }>;
}

const NewCategoryPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  const { backendApi } = await getServerPorts();
  const categoryListResult = await fetchCategoryList(backendApi.categories, locale);

  return (
    <CategoryNewScreen
      categoryListResult={categoryListResult}
      createCategoryAction={createCategory}
    />
  );
};

export default NewCategoryPage;
