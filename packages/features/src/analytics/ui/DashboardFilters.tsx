'use client';

import type { ChangeEvent, FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { TransactionType } from '@supertool/core/src/api-contract/types.gen';
import { MIN_SELECTABLE_DATE } from '@supertool/entities/src/period/model/period';
import { TRANSACTION_TYPE } from '@supertool/entities/src/transaction/model/transaction-type';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import { ALL_OPTION_VALUE } from './dashboard-filters/constants';
import { useDashboardFilters } from './dashboard-filters/use-dashboard-filters';
import styles from './DashboardFilters.module.scss';

interface Props {
  dateFrom: string;
  dateTo: string;
  maxDate: string;
  type?: TransactionType | undefined;
}

export const DashboardFilters: FC<Props> = ({ dateFrom, dateTo, maxDate, type }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.dashboardPage}.filters`);
  const { handleDateFromChange, handleDateToChange, handleTypeChange } = useDashboardFilters();

  const typeOptionList = [
    { value: ALL_OPTION_VALUE, label: translate('typeAll') },
    { value: TRANSACTION_TYPE.income, label: translate('typeIncome') },
    { value: TRANSACTION_TYPE.expense, label: translate('typeExpense') },
  ];

  return (
    <div className={styles.container}>
      <label className={styles.control}>
        <span className={styles.label}>{translate('dateFrom')}</span>
        <Input
          type="date"
          value={dateFrom}
          min={MIN_SELECTABLE_DATE}
          max={dateTo}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            handleDateFromChange(event.target.value);
          }}
          aria-label={translate('dateFrom')}
        />
      </label>
      <label className={styles.control}>
        <span className={styles.label}>{translate('dateTo')}</span>
        <Input
          type="date"
          value={dateTo}
          min={dateFrom}
          max={maxDate}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            handleDateToChange(event.target.value);
          }}
          aria-label={translate('dateTo')}
        />
      </label>
      <div className={styles.control}>
        <span className={styles.label}>{translate('type')}</span>
        <Select
          value={type ?? ALL_OPTION_VALUE}
          onValueChange={handleTypeChange}
          optionList={typeOptionList}
          ariaLabel={translate('type')}
        />
      </div>
    </div>
  );
};
