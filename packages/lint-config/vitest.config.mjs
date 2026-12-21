import { defineConfig } from 'vitest/config';

const TEST_TIMEOUT_MS = 600_000;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['**/*.test.mjs'],
    exclude: ['**/node_modules/**', 'fixtures/**'],
    testTimeout: TEST_TIMEOUT_MS,
  },
});
