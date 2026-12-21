import { fetchTransactions } from '@supertool/entities/src/transaction/api/fetch-transactions';

export const TransactionsScreen = async () => {
  const transactionList = await fetchTransactions();

  return <span>{transactionList.length}</span>;
};
