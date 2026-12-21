import type { FC } from 'react';

import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { Transaction } from '@supertool/entities/src/transaction/api/fetch-transactions';
import { TransactionList } from '@supertool/features/src/transactions-list/ui/TransactionList';

interface Props {
  backendApi: BackendApi;
  onSelect: (transaction: Transaction) => void;
}

export const TransactionsScreen: FC<Props> = ({ backendApi, onSelect }) => {
  onSelect.call(undefined, { id: 'first' });

  return <TransactionList backendApi={backendApi} />;
};
