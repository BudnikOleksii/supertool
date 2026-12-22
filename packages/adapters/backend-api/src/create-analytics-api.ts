import type { AnalyticsApi } from '@supertool/core/src/ports/backend-api';

import type { ResponseReader } from './create-response-reader';
import type { Client } from './generated/client';

import { AnalyticsApiService } from './generated/sdk.gen';

export const createAnalyticsApi = (client: Client, reader: ResponseReader): AnalyticsApi => ({
  getMonthlySummary: (query) =>
    reader.readContent(AnalyticsApiService.analyticsGetMonthlySummary({ client, query })),
  getCategoryBreakdown: (query) =>
    reader.readContent(AnalyticsApiService.analyticsGetCategoryBreakdown({ client, query })),
  getMonthlyTrend: (query) =>
    reader.readContent(AnalyticsApiService.analyticsGetMonthlyTrend({ client, query })),
  getTopCategories: (query) =>
    reader.readContent(AnalyticsApiService.analyticsGetTopCategories({ client, query })),
  getDailySpending: (query) =>
    reader.readContent(AnalyticsApiService.analyticsGetDailySpending({ client, query })),
  getByCategory: (query) =>
    reader.readContent(AnalyticsApiService.analyticsGetByCategory({ client, query })),
});
