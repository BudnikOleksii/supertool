import { SelectCheckbox } from '@supertool/features/src/bulk-delete/ui/SelectCheckbox';
import { TransactionList } from '@supertool/features/src/transactions-list/ui/TransactionList';

export const TransactionsScreen = () => (
  <TransactionList renderSelect={(id: string) => <SelectCheckbox id={id} />} />
);
