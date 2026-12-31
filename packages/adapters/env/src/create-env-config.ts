import { z } from 'zod';

import type { EnvConfig } from '@supertool/core/src/ports/env-config';

const HTTP_PROTOCOL_PATTERN = /^https?$/u;
const LOCAL_MONEY_TRACKER_URL = 'http://localhost:3000';
const LOCAL_HEALTH_AND_FOOD_URL = 'http://localhost:3002';

const prepareUrlSchema = (name: string) =>
  z.url({
    protocol: HTTP_PROTOCOL_PATTERN,
    error: `${name} must be set to an absolute http(s) URL`,
  });

const prepareToolUrlSchema = (name: string, localUrl: string) =>
  prepareUrlSchema(name)
    .default(localUrl)
    .transform((url) => new URL(url).origin);

const envSchema = z.object({
  API_URL: prepareUrlSchema('API_URL'),
  MONEY_TRACKER_URL: prepareToolUrlSchema('MONEY_TRACKER_URL', LOCAL_MONEY_TRACKER_URL),
  HEALTH_AND_FOOD_URL: prepareToolUrlSchema('HEALTH_AND_FOOD_URL', LOCAL_HEALTH_AND_FOOD_URL),
});

export const createEnvConfig = (): EnvConfig => {
  const result = envSchema.safeParse({
    API_URL: process.env.API_URL?.trim(),
    MONEY_TRACKER_URL: process.env.MONEY_TRACKER_URL?.trim() || undefined,
    HEALTH_AND_FOOD_URL: process.env.HEALTH_AND_FOOD_URL?.trim() || undefined,
  });

  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`, {
      cause: result.error,
    });
  }

  return {
    apiUrl: result.data.API_URL,
    moneyTrackerUrl: result.data.MONEY_TRACKER_URL,
    healthAndFoodUrl: result.data.HEALTH_AND_FOOD_URL,
  };
};
