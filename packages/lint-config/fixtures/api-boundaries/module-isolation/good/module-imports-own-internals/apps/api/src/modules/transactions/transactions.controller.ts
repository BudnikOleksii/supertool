import { TransactionResponseDto } from './dtos/transaction-response.dto';
import { formatTransactionsAsCsv } from './export/format-transactions-as-csv';

export const TRANSACTION_EXPORT = { dto: TransactionResponseDto, format: formatTransactionsAsCsv };
