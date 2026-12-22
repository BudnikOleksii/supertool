import type { StorybookConfig } from '@storybook/react-vite';

const SHARED_ENTRY_LIST = [
  '@supertool/shared/constants/i18n-namespace',
  '@supertool/shared/constants/validation',
  '@supertool/shared/utils/full-name',
].map((entry) => `@supertool/widgets > ${entry}`);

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
      optimizeDeps: { include: SHARED_ENTRY_LIST },
    });
  },
};

export default config;
