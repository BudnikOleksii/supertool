import type { NextConfig } from 'next';

import createNextIntlPlugin from 'next-intl/plugin';
import { join } from 'node:path';
import { z } from 'zod';

const withNextIntl = createNextIntlPlugin();

const MONOREPO_ROOT = join(import.meta.dirname, '../../');

const envSchema = z.object({
  API_URL: z.url().default('http://localhost:3001'),
});

const env = envSchema.parse({ API_URL: process.env.API_URL });

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: MONOREPO_ROOT,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    serverActions: {
      bodySizeLimit: '6mb',
    },
  },
  transpilePackages: [
    '@supertool/ui',
    '@supertool/lib',
    '@supertool/entities',
    '@supertool/features',
    '@supertool/shell',
    '@supertool/widgets',
  ],
  rewrites: async () => [
    {
      source: '/api/:path*',
      destination: `${env.API_URL}/api/:path*`,
    },
  ],
};

export default withNextIntl(nextConfig);
