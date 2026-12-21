import type { BackendApi } from '@supertool/core/src/ports/backend-api';

export const TransactionsScreen = async ({ backendApi }: { backendApi: BackendApi }) => {
  const transactionList = await backendApi.listTransactions();

  return <span>{transactionList.length}</span>;
};
