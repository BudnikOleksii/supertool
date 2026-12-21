import { Module } from '@nestjs/common';

import { AnalyticsCacheModule } from '../analytics/analytics-cache.module';

@Module({ imports: [AnalyticsCacheModule] })
export class TransactionsModule {}
