'use client';

import type { FC } from 'react';

import { useState } from 'react';

import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { ExecuteTransactionImportAction } from '../api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '../api/create-preview-transaction-import-action';

import { ImportFlow } from './ImportFlow';
import { ImportResultPanel } from './transactions-import/ImportResultPanel';

interface Props {
  previewAction: PreviewTransactionImportAction;
  executeAction: ExecuteTransactionImportAction;
}

export const TransactionsImport: FC<Props> = ({ previewAction, executeAction }) => {
  const [report, setReport] = useState<TransactionImportResponseDto | null>(null);

  if (report) {
    return <ImportResultPanel report={report} />;
  }

  return (
    <ImportFlow
      previewAction={previewAction}
      executeAction={executeAction}
      onImported={setReport}
    />
  );
};
