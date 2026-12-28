'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { FIRST_PAGE } from '@supertool/config/src/api-limits/pagination';
import type { RecurringTransactionStatus } from '@supertool/config/src/api-limits/recurring-transaction';
import { RECURRING_TRANSACTION_STATUS_LIST } from '@supertool/config/src/api-limits/recurring-transaction';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Select } from '@supertool/ui/src/select/Select';

import { buildRecurringListQuery } from '../model/build-recurring-list-query';
import styles from './RecurringStatusFilter.module.scss';

const ALL_OPTION_VALUE = 'all';

interface Props {
  status: RecurringTransactionStatus | undefined;
}

export const RecurringStatusFilter: FC<Props> = ({ status }) => {
  const translate = useTranslations(I18N_NAMESPACE.recurringTransactionsList);
  const router = useRouter();
  const pathname = usePathname();

  const handleStatusChange = (value: string) => {
    const nextStatus = RECURRING_TRANSACTION_STATUS_LIST.find((option) => option === value);

    router.replace(
      { pathname, query: buildRecurringListQuery({ status: nextStatus, page: FIRST_PAGE }) },
      { scroll: false },
    );
  };

  return (
    <div className={styles.container}>
      <Select
        value={status ?? ALL_OPTION_VALUE}
        onValueChange={handleStatusChange}
        optionList={[
          { value: ALL_OPTION_VALUE, label: translate('filter.all') },
          ...RECURRING_TRANSACTION_STATUS_LIST.map((option) => ({
            value: option,
            label: translate(`status.${option}`),
          })),
        ]}
        ariaLabel={translate('filter.label')}
      />
    </div>
  );
};
