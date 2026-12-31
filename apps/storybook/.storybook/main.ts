import type { StorybookConfig } from '@storybook/react-vite';

const resolveSourcePath = (relativePath: string): string =>
  decodeURIComponent(new URL(relativePath, import.meta.url).pathname);

const COMMONJS_PACKAGE_SOURCE_ALIAS = {
  '@supertool/core/src': resolveSourcePath('../../../packages/shared/core/src'),
  '@supertool/config/src': resolveSourcePath('../../../packages/shared/config/src'),
};

const NAVIGATION_ALIAS = {
  '@supertool/lib/src/i18n-navigation/navigation': resolveSourcePath('./navigation-stub.tsx'),
  'next/navigation': resolveSourcePath('./next-navigation-stub.ts'),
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
      resolve: { alias: { ...COMMONJS_PACKAGE_SOURCE_ALIAS, ...NAVIGATION_ALIAS } },
    });
  },
};

export default config;
