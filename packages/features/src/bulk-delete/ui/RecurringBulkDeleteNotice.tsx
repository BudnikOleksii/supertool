'use client';

import type { FC, PropsWithChildren } from 'react';

import { useMemo } from 'react';

import { BulkDeleteMessage } from './bulk-delete-area/BulkDeleteMessage';
import { useBarMessage } from './bulk-delete-area/use-bar-message';
import { RecurringBulkDeleteNoticeContext } from './notice-context/recurring-bulk-delete-notice-context';

const scrollIntoView = (element: HTMLDivElement | null): void => {
  element?.scrollIntoView({ block: 'nearest' });
};

export const RecurringBulkDeleteNotice: FC<PropsWithChildren> = ({ children }) => {
  const { barMessage, notifyPartialFailure, clearBarMessage } = useBarMessage();

  const contextValue = useMemo(
    () => ({ onPartialFailure: notifyPartialFailure, onClearNotice: clearBarMessage }),
    [notifyPartialFailure, clearBarMessage],
  );

  return (
    <RecurringBulkDeleteNoticeContext value={contextValue}>
      {barMessage !== null && (
        <div ref={scrollIntoView}>
          <BulkDeleteMessage itemKind="recurringTransaction" message={barMessage} />
        </div>
      )}
      {children}
    </RecurringBulkDeleteNoticeContext>
  );
};
