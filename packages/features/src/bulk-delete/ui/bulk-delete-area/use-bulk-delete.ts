import { unstable_rethrow } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

import type { BulkDeleteResult } from '../../model/bulk-delete-result';

const EMPTY_LIST_LENGTH = 0;
const NO_DELETIONS = 0;
const NO_FAILURES = 0;

export type DialogMessage =
  | { kind: 'error'; code: string }
  | { kind: 'totalFailure'; failedCount: number };

type RequestDelete = (idList: string[]) => Promise<BulkDeleteResult>;

interface UseBulkDeleteParams {
  requestDelete: RequestDelete;
  selectedIdSet: ReadonlySet<string>;
  onClearSelection: () => void;
  onPartialFailure: (deletedCount: number, failedCount: number) => void;
  onBeforeOpen: () => void;
  onStaleRows: () => void;
  onShownPage: (page: number) => void;
}

interface UseBulkDeleteResult {
  dialogIdList: string[] | null;
  isPending: boolean;
  dialogMessage: DialogMessage | null;
  handleOpen: () => void;
  handleClose: () => void;
  handleConfirm: () => void;
}

const fetchDeleteResult = async (
  requestDelete: RequestDelete,
  idList: string[],
): Promise<BulkDeleteResult> => {
  try {
    return await requestDelete(idList);
  } catch (error) {
    unstable_rethrow(error);

    return { status: 'error', code: UNKNOWN_ERROR_CODE };
  }
};

export const useBulkDelete = ({
  requestDelete,
  selectedIdSet,
  onClearSelection,
  onPartialFailure,
  onBeforeOpen,
  onStaleRows,
  onShownPage,
}: UseBulkDeleteParams): UseBulkDeleteResult => {
  const [dialogIdList, setDialogIdList] = useState<string[] | null>(null);
  const [dialogMessage, setDialogMessage] = useState<DialogMessage | null>(null);
  const [areRowsStale, setAreRowsStale] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleOpen = useCallback(() => {
    onBeforeOpen();
    setDialogMessage(null);
    setAreRowsStale(false);
    setDialogIdList([...selectedIdSet]);
  }, [onBeforeOpen, selectedIdSet]);

  const handleClose = useCallback(() => {
    if (isPending) {
      return;
    }

    if (areRowsStale) {
      onStaleRows();
    }

    setDialogIdList(null);
    setDialogMessage(null);
  }, [areRowsStale, isPending, onStaleRows]);

  const applyAnswer = useCallback(
    (deletedCount: number, failedCount: number) => {
      onClearSelection();

      if (deletedCount === NO_DELETIONS) {
        setDialogMessage({ kind: 'totalFailure', failedCount });
        setAreRowsStale(true);
        return;
      }

      if (failedCount > NO_FAILURES) {
        onPartialFailure(deletedCount, failedCount);
      }

      setDialogIdList(null);
    },
    [onClearSelection, onPartialFailure],
  );

  const handleResult = useCallback(
    (result: BulkDeleteResult) => {
      if (result.status === 'error') {
        setDialogMessage({ kind: 'error', code: result.code });
        return;
      }

      onShownPage(result.page);
      applyAnswer(result.deletedCount, result.failedList.length);
    },
    [applyAnswer, onShownPage],
  );

  const handleConfirm = useCallback(() => {
    if (!dialogIdList || dialogIdList.length === EMPTY_LIST_LENGTH) {
      return;
    }

    setDialogMessage(null);
    startTransition(async () => {
      handleResult(await fetchDeleteResult(requestDelete, dialogIdList));
    });
  }, [dialogIdList, handleResult, requestDelete]);

  return {
    dialogIdList,
    isPending,
    dialogMessage,
    handleOpen,
    handleClose,
    handleConfirm,
  };
};
