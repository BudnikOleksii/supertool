import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { LoggerModule } from 'nestjs-pino';

import type { Env } from './env.schema';

import { auth } from '../auth/auth';
import { AuthDatabaseLifecycle } from '../auth/auth-database.lifecycle';
import { runWithAuthRequest } from '../auth/auth-request-context';
import { DatabaseModule } from '../database/database.module';
import { AnalyticsModule } from '../modules/analytics/analytics.module';
import { DishesModule } from '../modules/dishes/dishes.module';
import { FoodDiaryModule } from '../modules/food-diary/food-diary.module';
import { HealthModule } from '../modules/health/health.module';
import { RecipesModule } from '../modules/recipes/recipes.module';
import { RecurringTransactionsModule } from '../modules/recurring-transactions/recurring-transactions.module';
import { TransactionCategoriesModule } from '../modules/transaction-categories/transaction-categories.module';
import { TransactionsModule } from '../modules/transactions/transactions.module';
import { UsersModule } from '../modules/users/users.module';
import { GlobalExceptionFilter } from '../shared/filters/global-exception.filter';
import { EnvModule } from './env.module';
import { ENV } from './env.schema';
import { buildLoggerOptions } from './logger-options';

const BODY_PARSER_LIMIT = '2mb';

@Module({
  imports: [
    EnvModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({ pinoHttp: buildLoggerOptions(env) }),
    }),
    AuthModule.forRoot({
      auth,
      disableGlobalAuthGuard: true,
      middleware: (request, _response, next) => runWithAuthRequest(request, next),
      bodyParser: {
        json: { limit: BODY_PARSER_LIMIT },
        urlencoded: { extended: true, limit: BODY_PARSER_LIMIT },
      },
    }),
    DatabaseModule,
    HealthModule,
    UsersModule,
    TransactionCategoriesModule,
    TransactionsModule,
    RecurringTransactionsModule,
    AnalyticsModule,
    DishesModule,
    FoodDiaryModule,
    RecipesModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: GlobalExceptionFilter }, AuthDatabaseLifecycle],
})
export class AppModule {}
