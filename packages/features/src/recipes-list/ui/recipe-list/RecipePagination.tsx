'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Pagination } from '@supertool/ui/src/pagination/Pagination';

import { buildRecipeListQuery } from '../../model/recipe-list-place';

interface Props {
  page: number;
  limit: number;
  total: number;
}

export const RecipePagination: FC<Props> = ({ page, limit, total }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesList}.pagination`);
  const router = useRouter();

  return (
    <Pagination
      page={page}
      limit={limit}
      total={total}
      onPageChange={(nextPage) => {
        router.replace(
          { pathname: ROUTES.recipes, query: buildRecipeListQuery({ page: nextPage }) },
          { scroll: false },
        );
      }}
      previousLabel={translate('previous')}
      nextLabel={translate('next')}
      renderInfo={(currentPage, totalPages) =>
        translate('info', { page: currentPage, total: totalPages })
      }
    />
  );
};
