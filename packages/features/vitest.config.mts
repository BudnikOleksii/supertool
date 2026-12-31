import { defineConfig } from 'vitest/config';

const CORE_BUILD_PATTERN = /\/packages\/shared\/core\/dist\//u;

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    server: { deps: { external: [CORE_BUILD_PATTERN] } },
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
