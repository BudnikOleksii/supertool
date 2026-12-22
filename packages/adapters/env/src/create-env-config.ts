import { z } from 'zod';

import type { EnvConfig } from '@supertool/core/src/ports/env-config';

const HTTP_PROTOCOL_PATTERN = /^https?$/u;

const envSchema = z.object({
  API_URL: z.url({
    protocol: HTTP_PROTOCOL_PATTERN,
    error: 'API_URL must be set to an absolute http(s) URL',
  }),
});

export const createEnvConfig = (): EnvConfig => {
  const result = envSchema.safeParse({ API_URL: process.env.API_URL?.trim() });

  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`, {
      cause: result.error,
    });
  }

  return { apiUrl: result.data.API_URL };
};
