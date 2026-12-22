import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['**/*.test.mjs', '../check-i18n-parity.test.mjs'],
  },
});
