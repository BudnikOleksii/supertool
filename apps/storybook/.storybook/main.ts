import type { StorybookConfig } from '@storybook/react-vite';

const SHARED_ENTRY_LIST = [
  '@supertool/shared/constants/i18n-namespace',
  '@supertool/shared/constants/validation',
].map((entry) => `@supertool/widgets > ${entry}`);

// Core is built to CommonJS, which Vite does not convert for a linked package: read its source
const DUAL_PACKAGE_ALIAS = {
  find: /^@supertool\/core\/src\//u,
  replacement: new URL('../../../packages/shared/core/src/', import.meta.url).pathname,
};

const config: StorybookConfig = {
  stories: ['../src/stories/**/*.stories.tsx'],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    '@storybook/addon-themes',
    '@storybook/addon-vitest',
  ],
  framework: '@storybook/react-vite',
  core: {
    disableTelemetry: true,
  },
  viteFinal: async (viteConfig) => {
    const { mergeConfig } = await import('vite');

    return mergeConfig(viteConfig, {
      resolve: { alias: [DUAL_PACKAGE_ALIAS] },
      optimizeDeps: { include: SHARED_ENTRY_LIST },
    });
  },
};

export default config;
