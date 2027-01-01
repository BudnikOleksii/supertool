'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { RECIPE_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/recipe';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { buildListPlaceQuery } from '@supertool/entities/src/transaction/model/list-place';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { useSearchField } from '@supertool/lib/src/search-field/use-search-field';
import { Input } from '@supertool/ui/src/input/Input';

interface Props {
  search: string | undefined;
}

export const RecipeSearch: FC<Props> = ({ search }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesList}.search`);
  const router = useRouter();
  const { searchTerm, handleTermChange } = useSearchField({
    urlSearch: search ?? '',
    onSearchChange: (nextSearch) => {
      router.replace(
        {
          pathname: ROUTES.recipes,
          query: buildListPlaceQuery({ search: nextSearch || undefined, page: FIRST_PAGE }),
        },
        { scroll: false },
      );
    },
  });

  return (
    <Input
      type="search"
      value={searchTerm}
      onChange={(event) => {
        handleTermChange(event.target.value);
      }}
      placeholder={translate('placeholder')}
      aria-label={translate('label')}
      maxLength={RECIPE_SEARCH_MAX_LENGTH}
    />
  );
};
