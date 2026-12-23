'use client';

import type { FC } from 'react';

import { Checkbox } from '@supertool/ui/src/checkbox/Checkbox';

import { useBulkDeleteContext } from './selection-context/bulk-delete-context';

interface Props {
  id: string;
  label: string;
}

export const TransactionSelectCheckbox: FC<Props> = ({ id, label }) => {
  const { selectedIdSet, isSubmitting, onToggleSelection } = useBulkDeleteContext();

  return (
    <Checkbox
      checked={selectedIdSet.has(id)}
      disabled={isSubmitting}
      aria-label={label}
      onCheckedChange={() => {
        onToggleSelection(id);
      }}
    />
  );
};
