import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

import { createAnalyticsApi } from './create-analytics-api';
import { createCategoriesApi } from './create-categories-api';
import { createRequestHeaders } from './create-request-headers';
import { createResponseReader } from './create-response-reader';
import { createTransactionsApi } from './create-transactions-api';
import { createUsersApi } from './create-users-api';
import { createClient, createConfig } from './generated/client';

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
  const client = createClient(
    createConfig({ baseUrl: apiUrl, headers: createRequestHeaders(cookieHeader), parseAs: 'json' }),
  );
  const reader = createResponseReader(errorReporter);

  return {
    transactions: createTransactionsApi(client, reader),
    categories: createCategoriesApi(client, reader),
    analytics: createAnalyticsApi(client, reader),
    users: createUsersApi(client, reader),
  };
};
