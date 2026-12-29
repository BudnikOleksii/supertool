'use client';

import type { FC } from 'react';

import { Checkbox } from '@supertool/ui/src/checkbox/Checkbox';

import { useBulkDeleteContext } from './selection-context/bulk-delete-context';

interface Props {
  id: string;
}

export const TransactionSelectCheckbox: FC<Props> = ({ id }) => {
  const { selectedIdSet, isSubmitting, selectRowLabel, onToggleSelection } = useBulkDeleteContext();

  return (
    <Checkbox
      checked={selectedIdSet.has(id)}
      disabled={isSubmitting}
      aria-label={selectRowLabel}
      onCheckedChange={() => {
        onToggleSelection(id);
      }}
    />
  );
};
