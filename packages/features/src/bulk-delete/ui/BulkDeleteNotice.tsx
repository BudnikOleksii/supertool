'use client';

import type { FC, PropsWithChildren } from 'react';

import { useMemo } from 'react';

import type { BulkDeleteItemKind } from './bulk-delete-area/use-item-translations';

import { BulkDeleteMessage } from './bulk-delete-area/BulkDeleteMessage';
import { useBarMessage } from './bulk-delete-area/use-bar-message';
import { BulkDeleteNoticeContext } from './notice-context/bulk-delete-notice-context';

const scrollIntoView = (element: HTMLDivElement | null): void => {
  element?.scrollIntoView({ block: 'nearest' });
};

interface Props {
  itemKind: BulkDeleteItemKind;
}

export const BulkDeleteNotice: FC<PropsWithChildren<Props>> = ({ itemKind, children }) => {
  const { barMessage, notifyPartialFailure, clearBarMessage } = useBarMessage();

  const contextValue = useMemo(
    () => ({ onPartialFailure: notifyPartialFailure, onClearNotice: clearBarMessage }),
    [notifyPartialFailure, clearBarMessage],
  );

  return (
    <BulkDeleteNoticeContext value={contextValue}>
      {barMessage !== null && (
        <div ref={scrollIntoView}>
          <BulkDeleteMessage itemKind={itemKind} message={barMessage} />
        </div>
      )}
      {children}
    </BulkDeleteNoticeContext>
  );
};
