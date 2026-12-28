import { Module } from '@nestjs/common';

import { AnalyticsCacheModule } from '../analytics/analytics-cache.module';
import { TransactionCategoriesModule } from '../transaction-categories/transaction-categories.module';
import { DueTransactionsScheduler } from './due-transactions.scheduler';
import { DueTransactionsService } from './due-transactions.service';
import { RecurringTransactionDatesService } from './recurring-transaction-dates.service';
import { RecurringTransactionsController } from './recurring-transactions.controller';
import { RecurringTransactionsRepository } from './recurring-transactions.repository';
import { RecurringTransactionsService } from './recurring-transactions.service';

@Module({
  imports: [AnalyticsCacheModule, TransactionCategoriesModule],
  controllers: [RecurringTransactionsController],
  providers: [
    RecurringTransactionsService,
    RecurringTransactionsRepository,
    RecurringTransactionDatesService,
    DueTransactionsService,
    DueTransactionsScheduler,
  ],
})
export class RecurringTransactionsModule {}
