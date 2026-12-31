'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { startTransition } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import { MIN_SELECTABLE_DATE } from '@supertool/entities/src/period/model/period';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { DateField } from '@supertool/ui/src/date-field/DateField';
import { Select } from '@supertool/ui/src/select/Select';

import type { DashboardQueryChange } from '../model/build-dashboard-query';

import { getNextDashboardFilter } from '../model/dashboard-filter';
import { useShownFilter } from './dashboard-filters/use-shown-filter';
import styles from './DashboardFilters.module.scss';

interface Props {
  dateFrom: string;
  dateTo: string;
  maxDate: string;
  type?: TransactionType | undefined;
}

const ALL_OPTION_VALUE = 'all';

export const DashboardFilters: FC<Props> = ({ dateFrom, dateTo, maxDate, type }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.analytics}.filters`);
  const router = useRouter();
  const pathname = usePathname();
  const [shownFilter, setShownFilter] = useShownFilter({ dateFrom, dateTo, type });

  const applyChange = (change: DashboardQueryChange): void => {
    const nextFilter = getNextDashboardFilter(shownFilter, change);
    const query = Object.fromEntries(new URLSearchParams(nextFilter.query));

    startTransition(() => {
      setShownFilter(nextFilter);
      router.replace({ pathname, query }, { scroll: false });
    });
  };

  const handleDateFromChange = (value: string | undefined): void => {
    applyChange({ dateFrom: value, dateTo: shownFilter.dateTo });
  };

  const handleDateToChange = (value: string | undefined): void => {
    applyChange({ dateFrom: shownFilter.dateFrom, dateTo: value });
  };

  const handleTypeChange = (value: string): void => {
    applyChange({ type: value === ALL_OPTION_VALUE ? undefined : value });
  };

  const typeOptionList = [
    { value: ALL_OPTION_VALUE, label: translate('typeAll') },
    { value: TRANSACTION_TYPE.income, label: translate('typeIncome') },
    { value: TRANSACTION_TYPE.expense, label: translate('typeExpense') },
  ];

  return (
    <div className={styles.container}>
      <label className={styles.control}>
        <span className={styles.label}>{translate('dateFrom')}</span>
        <DateField
          label={translate('dateFrom')}
          value={shownFilter.dateFrom}
          min={MIN_SELECTABLE_DATE}
          max={shownFilter.dateTo}
          onValueChange={handleDateFromChange}
        />
      </label>
      <label className={styles.control}>
        <span className={styles.label}>{translate('dateTo')}</span>
        <DateField
          label={translate('dateTo')}
          value={shownFilter.dateTo}
          min={shownFilter.dateFrom}
          max={maxDate}
          onValueChange={handleDateToChange}
        />
      </label>
      <div className={styles.control}>
        <span className={styles.label}>{translate('type')}</span>
        <Select
          value={shownFilter.type ?? ALL_OPTION_VALUE}
          onValueChange={handleTypeChange}
          optionList={typeOptionList}
          ariaLabel={translate('type')}
        />
      </div>
    </div>
  );
};
