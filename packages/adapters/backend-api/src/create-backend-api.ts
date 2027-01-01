import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

import { createAnalyticsApi } from './create-analytics-api';
import { createCategoriesApi } from './create-categories-api';
import { createDishesApi } from './create-dishes-api';
import { createFoodDiaryApi } from './create-food-diary-api';
import { createRecipesApi } from './create-recipes-api';
import { createRecurringTransactionsApi } from './create-recurring-transactions-api';
import { createResponseReader } from './create-response-reader';
import { createTransactionsApi } from './create-transactions-api';
import { createUsersApi } from './create-users-api';
import { createClient, createConfig } from './generated/client';
import { setCookieHeader } from './set-cookie-header';

export interface CreateBackendApiParams {
  apiUrl: string;
  cookieHeader: string;
  errorReporter: ErrorReporter;
}

export const createBackendApi = ({
  apiUrl,
  cookieHeader,
  errorReporter,
}: CreateBackendApiParams): BackendApi => {
  const client = createClient(createConfig({ baseUrl: apiUrl, parseAs: 'json' }));

  client.interceptors.request.use((request) => setCookieHeader(request, cookieHeader));

  const reader = createResponseReader(errorReporter);

  return {
    transactions: createTransactionsApi(client, reader),
    recurringTransactions: createRecurringTransactionsApi(client, reader),
    categories: createCategoriesApi(client, reader),
    dishes: createDishesApi(client, reader),
    recipes: createRecipesApi(client, reader),
    foodDiary: createFoodDiaryApi(client, reader),
    analytics: createAnalyticsApi(client, reader),
    users: createUsersApi(client, reader),
  };
};
