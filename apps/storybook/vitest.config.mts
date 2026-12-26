import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const REDUCED_MOTION_TAG = 'reduced-motion';
const REDUCED_MOTION_PROJECT_NAME = 'storybook-reduced-motion';

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [storybookTest({ tags: { exclude: [REDUCED_MOTION_TAG] } })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
      {
        plugins: [storybookTest({ tags: { include: [REDUCED_MOTION_TAG] } })],
        test: {
          name: REDUCED_MOTION_PROJECT_NAME,
          browser: {
            enabled: true,
            provider: playwright({ contextOptions: { reducedMotion: 'reduce' } }),
            headless: true,
            instances: [{ browser: 'chromium', name: `${REDUCED_MOTION_PROJECT_NAME} (chromium)` }],
          },
        },
      },
    ],
  },
});
