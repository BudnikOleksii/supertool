import type { StorybookConfig } from '@storybook/react-vite';

const resolveSourceDirectory = (relativePath: string): string =>
  decodeURIComponent(new URL(relativePath, import.meta.url).pathname);

const COMMONJS_PACKAGE_SOURCE_ALIAS = {
  '@supertool/core/src': resolveSourceDirectory('../../../packages/shared/core/src'),
  '@supertool/config/src': resolveSourceDirectory('../../../packages/shared/config/src'),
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
      resolve: { alias: COMMONJS_PACKAGE_SOURCE_ALIAS },
    });
  },
};

export default config;
