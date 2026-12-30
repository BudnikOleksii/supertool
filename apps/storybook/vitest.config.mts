import type { PlaywrightProviderOptions } from '@vitest/browser-playwright';
import type { TestProjectInlineConfiguration } from 'vitest/config';
import type { BrowserCommand } from 'vitest/node';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

interface StoryKind {
  projectName: string;
  tags: { include?: string[]; exclude?: string[] };
  providerOptions?: PlaywrightProviderOptions;
}

const REDUCED_MOTION_TAG = 'reduced-motion';

const THEME_LIST = ['light', 'dark'];

const STORY_KIND_LIST: StoryKind[] = [
  { projectName: 'storybook', tags: { exclude: [REDUCED_MOTION_TAG] } },
  {
    projectName: 'storybook-reduced-motion',
    tags: { include: [REDUCED_MOTION_TAG] },
    providerOptions: { contextOptions: { reducedMotion: 'reduce' } },
  },
];

const prepareStoryProject = (
  { projectName, tags, providerOptions }: StoryKind,
  theme: string,
): TestProjectInlineConfiguration => {
  const name = `${projectName}-${theme}`;

  return {
    plugins: [storybookTest({ tags, initialGlobals: { theme } })],
    test: {
      name,
      browser: {
        enabled: true,
        provider: playwright(providerOptions),
        headless: true,
        instances: [{ browser: 'chromium', name: `${name} (chromium)` }],
      },
    },
  };
};

const PAGE_START = 0;

const hoverButton: BrowserCommand<[name: string]> = async ({ iframe }, name) => {
  await iframe.getByRole('button', { name }).hover();
};

const pressMouse: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.down();
};

const releaseMouse: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.up();
  await page.mouse.move(PAGE_START, PAGE_START);
};

const BROWSER_TEST_PROJECT: TestProjectInlineConfiguration = {
  test: {
    name: 'browser-tests',
    include: ['src/browser-tests/**/*.test.tsx'],
    browser: {
      enabled: true,
      provider: playwright(),
      headless: true,
      instances: [{ browser: 'chromium' }],
      commands: { hoverButton, pressMouse, releaseMouse },
    },
  },
};

export default defineConfig({
  test: {
    projects: [
      ...STORY_KIND_LIST.flatMap((storyKind) =>
        THEME_LIST.map((theme) => prepareStoryProject(storyKind, theme)),
      ),
      BROWSER_TEST_PROJECT,
      { test: { name: 'config', environment: 'node', include: ['vitest.config.test.mts'] } },
    ],
  },
});
