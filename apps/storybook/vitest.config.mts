import type { PlaywrightProviderOptions } from '@vitest/browser-playwright';
import type { TestProjectInlineConfiguration } from 'vitest/config';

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

export default defineConfig({
  test: {
    projects: [
      ...STORY_KIND_LIST.flatMap((storyKind) =>
        THEME_LIST.map((theme) => prepareStoryProject(storyKind, theme)),
      ),
      { test: { name: 'config', environment: 'node', include: ['vitest.config.test.mts'] } },
    ],
  },
});
