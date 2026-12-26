import { describe, expect, it, vi } from 'vitest';

import config from './vitest.config.mts';

interface StorybookTestOptions {
  initialGlobals: { theme: string };
  tags: { include?: string[]; exclude?: string[] };
}

interface StoryProject {
  plugins: [StorybookTestOptions];
  test: { name: string; browser: { instances: { name: string }[] } };
}

const REDUCED_MOTION_TAG_LIST = ['reduced-motion'];
const STORY_PROJECT_COUNT = 4;

vi.mock('@storybook/addon-vitest/vitest-plugin', () => ({
  storybookTest: (options: StorybookTestOptions) => options,
}));

const checkIsStoryProject = (project: unknown): project is StoryProject =>
  typeof project === 'object' && project !== null && 'plugins' in project;

const storyProjectList = (config.test?.projects ?? []).filter((project) =>
  checkIsStoryProject(project),
);

describe('the story projects', () => {
  it('are one project per theme and kind of story', () => {
    expect(storyProjectList).toHaveLength(STORY_PROJECT_COUNT);
  });

  describe.each([
    { theme: 'light', otherTheme: 'dark' },
    { theme: 'dark', otherTheme: 'light' },
  ])('in the $theme theme', ({ theme, otherTheme }) => {
    it.each([
      { kind: 'without the tag', tags: { exclude: REDUCED_MOTION_TAG_LIST } },
      { kind: 'with the tag', tags: { include: REDUCED_MOTION_TAG_LIST } },
    ])('run every story $kind reduced-motion and name the theme', ({ tags }) => {
      const matchingProjectList = storyProjectList.filter(
        ({ plugins: [options] }) =>
          options.initialGlobals.theme === theme &&
          JSON.stringify(options.tags) === JSON.stringify(tags),
      );
      const expectedName = expect.stringMatching(new RegExp(`^(?!.*${otherTheme}).*${theme}`, 'u'));

      expect(matchingProjectList).toMatchObject([
        { test: { name: expectedName, browser: { instances: [{ name: expectedName }] } } },
      ]);
    });
  });
});
