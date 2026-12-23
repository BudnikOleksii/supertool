'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Checkbox } from '@supertool/ui/src/checkbox/Checkbox';

import { useBulkDeleteContext } from './selection-context/bulk-delete-context';

interface Props {
  id: string;
}

export const TransactionSelectCheckbox: FC<Props> = ({ id }) => {
  const translate = useTranslations(I18N_NAMESPACE.bulkDelete);
  const { selectedIdSet, isSubmitting, onToggleSelection } = useBulkDeleteContext();

  return (
    <Checkbox
      checked={selectedIdSet.has(id)}
      disabled={isSubmitting}
      aria-label={translate('selectRow')}
      onCheckedChange={() => {
        onToggleSelection(id);
      }}
    />
  );
};
