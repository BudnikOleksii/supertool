import type { StorybookConfig } from '@storybook/react-vite';

// Core and config are built to CommonJS, which Vite does not convert for a linked package: read their source
const DUAL_PACKAGE_ALIAS = {
  '@supertool/core/src': new URL('../../../packages/shared/core/src', import.meta.url).pathname,
  '@supertool/config/src': new URL('../../../packages/shared/config/src', import.meta.url).pathname,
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
      resolve: { alias: DUAL_PACKAGE_ALIAS },
    });
  },
};

export default config;
