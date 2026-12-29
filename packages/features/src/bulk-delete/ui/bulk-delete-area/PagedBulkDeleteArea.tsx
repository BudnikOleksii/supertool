'use client';

import type { FC, ReactNode } from 'react';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

import { usePathname, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';

import type { BulkDeleteResult } from '../../model/bulk-delete-result';
import type { BulkDeleteItemKind } from './use-item-translations';

import { useBulkDeleteNoticeContext } from '../notice-context/bulk-delete-notice-context';
import { buildPageQuery } from './build-page-query';
import { BulkDeleteArea } from './BulkDeleteArea';
import { useBarMessage } from './use-bar-message';

interface Props {
  itemKind: BulkDeleteItemKind;
  visibleIdList: string[];
  page: number;
  requestDelete: (idList: string[]) => Promise<BulkDeleteResult>;
  children: ReactNode;
}

export const PagedBulkDeleteArea: FC<Props> = ({
  itemKind,
  visibleIdList,
  page,
  requestDelete,
  children,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { barMessage, notifyOverCap, clearBarMessage } = useBarMessage();
  const { onPartialFailure, onClearNotice } = useBulkDeleteNoticeContext();

  const handleShownPage = (shownPage: number): void => {
    if (shownPage === page) {
      return;
    }

    router.replace({ pathname, query: buildPageQuery(searchParams.toString(), shownPage) });
    router.refresh();
  };

  const handleClearMessage = useCallback(() => {
    clearBarMessage();
    onClearNotice();
  }, [clearBarMessage, onClearNotice]);

  return (
    <BulkDeleteArea
      itemKind={itemKind}
      visibleIdList={visibleIdList}
      requestDelete={requestDelete}
      message={barMessage}
      onOverCap={notifyOverCap}
      onPartialFailure={onPartialFailure}
      onClearMessage={handleClearMessage}
      onStaleRows={() => {
        router.refresh();
      }}
      onShownPage={handleShownPage}
    >
      {children}
    </BulkDeleteArea>
  );
};
