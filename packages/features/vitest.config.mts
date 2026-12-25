import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: [
            'src/bulk-delete/ui/bulk-delete-provider/use-transaction-selection.test.ts',
            'src/transactions-export/ui/export-menu/download-blob.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: [
            'src/**/*.test.tsx',
            'src/bulk-delete/ui/bulk-delete-provider/use-transaction-selection.test.ts',
            'src/transactions-export/ui/export-menu/download-blob.test.ts',
          ],
        },
      },
    ],
  },
});
