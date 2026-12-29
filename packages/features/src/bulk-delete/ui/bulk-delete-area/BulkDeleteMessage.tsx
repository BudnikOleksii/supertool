'use client';

import type { FC } from 'react';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

import type { BarMessage } from './use-bar-message';
import type { BulkDeleteItemKind } from './use-item-translations';

import { useItemTranslations } from './use-item-translations';

interface Props {
  itemKind: BulkDeleteItemKind;
  message: BarMessage;
}

export const BulkDeleteMessage: FC<Props> = ({ itemKind, message }) => {
  const translateItem = useItemTranslations(itemKind);

  return (
    <Alert variant="default">
      <AlertDescription>
        {message.kind === 'partial'
          ? translateItem('partial', {
              deleted: message.deletedCount,
              failed: message.failedCount,
            })
          : translateItem('overCap', { cap: MAX_BULK_DELETE_IDS })}
      </AlertDescription>
    </Alert>
  );
};
