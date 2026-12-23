'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';

import { TRANSACTION_SEARCH_MAX_LENGTH } from '@supertool/config/src/api-limits/transaction-search';
import {
  TRANSACTION_SORT_BY,
  TRANSACTION_SORT_ORDER,
} from '@supertool/config/src/api-limits/transaction-sort';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { CategoryPicker } from '@supertool/entities/src/category/ui/CategoryPicker';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import type { TransactionsSearchParams } from '../model/parse-transactions-search-params';

import { checkHasActiveFilters } from '../model/check-has-active-filters';
import { getStaleCategoryId } from '../model/get-stale-category-id';
import { useFilterQuery } from './transaction-filters/use-filter-query';
import { useSearchField } from './transaction-filters/use-search-field';
import styles from './TransactionFilters.module.scss';

interface Props {
  categoryList: CategoryResponseDto[];
  params: TransactionsSearchParams;
}

const ALL_OPTION_VALUE = 'all';
const NO_FILTER = '';

type TranslateFn = (key: string) => string;

interface FilterOption {
  value: string;
  label: string;
}

interface FilterOptionLists {
  typeOptionList: FilterOption[];
  sortByOptionList: FilterOption[];
  sortOrderOptionList: FilterOption[];
}

const buildFilterOptionLists = (translate: TranslateFn): FilterOptionLists => ({
  typeOptionList: [
    { value: ALL_OPTION_VALUE, label: translate('typeAll') },
    { value: TRANSACTION_TYPE.income, label: translate('typeIncome') },
    { value: TRANSACTION_TYPE.expense, label: translate('typeExpense') },
  ],
  sortByOptionList: [
    { value: TRANSACTION_SORT_BY.date, label: translate('sortByDate') },
    { value: TRANSACTION_SORT_BY.amount, label: translate('sortByAmount') },
  ],
  sortOrderOptionList: [
    { value: TRANSACTION_SORT_ORDER.desc, label: translate('sortOrderDescending') },
    { value: TRANSACTION_SORT_ORDER.asc, label: translate('sortOrderAscending') },
  ],
});

export const TransactionFilters: FC<Props> = ({ categoryList, params }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.transactionsList}.filters`);
  const router = useRouter();
  const pathname = usePathname();
  const applyChange = useFilterQuery((query) => {
    router.replace({ pathname, query }, { scroll: false });
  });

  const { searchTerm, handleTermChange, handleClear } = useSearchField({
    urlSearch: params.search ?? '',
    onSearchChange: (search) => {
      applyChange({ search });
    },
    onClear: () => {
      applyChange({ type: NO_FILTER, categoryId: NO_FILTER, search: NO_FILTER });
    },
  });

  const staleCategoryId = getStaleCategoryId(categoryList, params);
  const dropCategory = useEffectEvent(() => {
    applyChange({ categoryId: NO_FILTER });
  });

  useEffect(() => {
    if (staleCategoryId !== undefined) {
      dropCategory();
    }
  }, [staleCategoryId]);

  const { typeOptionList, sortByOptionList, sortOrderOptionList } =
    buildFilterOptionLists(translate);

  return (
    <div className={styles.container}>
      <div className={styles.control}>
        <Input
          type="search"
          value={searchTerm}
          onChange={(event) => {
            handleTermChange(event.target.value);
          }}
          placeholder={translate('searchPlaceholder')}
          aria-label={translate('searchLabel')}
          maxLength={TRANSACTION_SEARCH_MAX_LENGTH}
        />
      </div>
      <div className={styles.control}>
        <Select
          value={params.type ?? ALL_OPTION_VALUE}
          onValueChange={(value) => {
            applyChange({
              type: value === ALL_OPTION_VALUE ? NO_FILTER : value,
              categoryId: NO_FILTER,
            });
          }}
          optionList={typeOptionList}
          ariaLabel={translate('typeLabel')}
        />
      </div>
      <div className={styles.control}>
        <CategoryPicker
          categoryList={categoryList}
          transactionType={params.type ?? ''}
          value={params.categoryId ?? NO_FILTER}
          onValueChange={(categoryId) => {
            applyChange({ categoryId });
          }}
          ariaLabel={translate('categoryAll')}
          showAllOption
        />
      </div>
      <div className={styles.control}>
        <Select
          value={params.sortBy}
          onValueChange={(sortBy) => {
            applyChange({ sortBy });
          }}
          optionList={sortByOptionList}
          ariaLabel={translate('sortByLabel')}
        />
      </div>
      <div className={styles.control}>
        <Select
          value={params.sortOrder}
          onValueChange={(sortOrder) => {
            applyChange({ sortOrder });
          }}
          optionList={sortOrderOptionList}
          ariaLabel={translate('sortOrderLabel')}
        />
      </div>
      {checkHasActiveFilters(params) && (
        <Button variant="outline" onClick={handleClear}>
          {translate('clear')}
        </Button>
      )}
    </div>
  );
};
