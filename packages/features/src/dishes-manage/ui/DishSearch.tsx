'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { DISH_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/dish';
import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { useSearchField } from '@supertool/lib/src/search-field/use-search-field';
import { Input } from '@supertool/ui/src/input/Input';

import { buildDishListQuery } from '../model/build-dish-list-query';

interface Props {
  search: string | undefined;
}

export const DishSearch: FC<Props> = ({ search }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dishesManage}.search`);
  const router = useRouter();
  const { searchTerm, handleTermChange } = useSearchField({
    urlSearch: search ?? '',
    onSearchChange: (nextSearch) => {
      router.replace(
        {
          pathname: ROUTES.dishes,
          query: buildDishListQuery({ search: nextSearch || undefined, page: FIRST_PAGE }),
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
      maxLength={DISH_SEARCH_MAX_LENGTH}
    />
  );
};
