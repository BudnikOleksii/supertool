import { describe, expect, it } from 'vitest';

import {
  formatGithubOutput,
  getJobDecision,
  JOB,
  JOB_LIST,
  mergeJobDecisionList,
  prepareFullRunDecision,
  REASON,
} from './changed-areas.mjs';

const getRunningJobList = (decision) => JOB_LIST.filter((job) => decision.jobs[job].run);

const ALWAYS_JOB_LIST = [JOB.FMT_CHECK, JOB.AI_SETUP];

const ANY_CODE_JOB_LIST = [
  JOB.LINT,
  JOB.ARCH_CONTOUR,
  JOB.FMT_CHECK,
  JOB.AI_SETUP,
  JOB.TYPE_CHECK,
  JOB.BUILD,
  JOB.TEST,
  JOB.STORYBOOK,
];

describe('getJobDecision', () => {
  describe('one changed area', () => {
    it('runs only the jobs that always run for a docs-only change', () => {
      const actual = getJobDecision([
        'docs/modernization/README.md',
        'CLAUDE.md',
        'apps/e2e/AGENTS.md',
        '.claude/skills/create-pr/SKILL.md',
        'docs/sdd/diagram.png',
      ]);

      expect(getRunningJobList(actual)).toEqual(ALWAYS_JOB_LIST);
      expect(actual.runEverything).toBe(false);
    });

    it('runs only the jobs that always run for an empty diff', () => {
      expect(getRunningJobList(getJobDecision([]))).toEqual(ALWAYS_JOB_LIST);
    });

    it('runs the code jobs and e2e, but not client-drift, for a single frontend package', () => {
      const actual = getJobDecision(['packages/ui/src/components/button/Button.tsx']);

      expect(getRunningJobList(actual)).toEqual([...ANY_CODE_JOB_LIST, JOB.E2E]);
    });

    it('adds client-drift and e2e for an API-only change', () => {
      const actual = getJobDecision(['apps/api/src/users/users.service.ts']);

      expect(getRunningJobList(actual)).toEqual([...ANY_CODE_JOB_LIST, JOB.CLIENT_DRIFT, JOB.E2E]);
      expect(actual.jobs[JOB.CLIENT_DRIFT].reason).toBe('apps/api/src/users/users.service.ts');
    });

    it.each([
      'packages/shared/core/src/api-contract/types.gen.ts',
      'packages/adapters/backend-api/openapi-ts.config.ts',
    ])('adds client-drift for %s, a part of the generated client', (path) => {
      expect(getJobDecision([path]).jobs[JOB.CLIENT_DRIFT].run).toBe(true);
    });

    it('adds stylelint for a styles-only change and leaves i18n-parity and client-drift off', () => {
      const actual = getJobDecision(['packages/ui/src/components/button/Button.module.scss']);

      expect(getRunningJobList(actual)).toEqual([
        JOB.LINT,
        JOB.ARCH_CONTOUR,
        JOB.FMT_CHECK,
        JOB.AI_SETUP,
        JOB.TYPE_CHECK,
        JOB.STYLELINT,
        JOB.BUILD,
        JOB.TEST,
        JOB.STORYBOOK,
        JOB.E2E,
      ]);
    });

    it('adds i18n-parity for a messages-only change', () => {
      const actual = getJobDecision(['apps/money-tracker/messages/uk.json']);

      expect(getRunningJobList(actual)).toEqual([...ANY_CODE_JOB_LIST, JOB.I18N_PARITY, JOB.E2E]);
    });

    it('adds i18n-parity when the parity script itself changes, without e2e', () => {
      const actual = getJobDecision(['scripts/check-i18n-parity.mjs']);

      expect(getRunningJobList(actual)).toEqual([...ANY_CODE_JOB_LIST, JOB.I18N_PARITY]);
    });

    it('runs stylelint when a package manifest changes', () => {
      expect(getJobDecision(['packages/ui/package.json']).jobs[JOB.STYLELINT].run).toBe(true);
    });

    it('runs e2e but no API jobs for a Dockerfile change', () => {
      const actual = getJobDecision(['docker/web.Dockerfile']);

      expect(getRunningJobList(actual)).toEqual([...ANY_CODE_JOB_LIST, JOB.E2E]);
    });
  });

  describe('ai-setup', () => {
    it.each([
      'docs/modernization/README.md',
      'apps/api/src/users/users.service.ts',
      'skills-lock.json',
    ])('runs when only %s changes', (path) => {
      expect(getJobDecision([path]).jobs[JOB.AI_SETUP]).toEqual({
        run: true,
        reason: REASON.ALWAYS,
      });
    });
  });

  describe('switcher constants the parity script reads', () => {
    it.each([
      'packages/shell/src/components/theme-switcher/constants.ts',
      'packages/shared/config/src/i18n/locales.ts',
    ])('adds i18n-parity when the switcher constants in %s change', (path) => {
      expect(getJobDecision([path]).jobs[JOB.I18N_PARITY]).toEqual({ run: true, reason: path });
    });
  });

  describe('run-everything paths, afk inputs and the architecture contour', () => {
    it.each([
      'pnpm-lock.yaml',
      '.github/workflows/ci.yml',
      '.github/actions/env-versions/action.yml',
      'turbo.json',
      'pnpm-workspace.yaml',
      'package.json',
      '.nvmrc',
      'afk.config.json',
      'scripts/ops/changed-areas.mjs',
    ])('runs everything when %s changes', (path) => {
      const actual = getJobDecision(['docs/modernization/README.md', path]);

      expect(getRunningJobList(actual)).toEqual(JOB_LIST);
      expect(actual.runEverything).toBe(true);
      expect(actual.jobs[JOB.E2E].reason).toBe(path);
    });

    it('runs the code jobs, not e2e, for the specs the afk tests take as input', () => {
      const actual = getJobDecision(['docs/specs/transactions/spec.md']);

      expect(getRunningJobList(actual)).toEqual(ANY_CODE_JOB_LIST);
      expect(getJobDecision(['docs/changes/12-export/tasks.md']).jobs[JOB.TEST].run).toBe(true);
    });

    it('runs the code jobs, not e2e, for the afk scripts', () => {
      expect(getRunningJobList(getJobDecision(['scripts/afk/queue.mjs']))).toEqual(
        ANY_CODE_JOB_LIST,
      );
    });

    it.each([
      'packages/lint-config/rules/registry.mjs',
      'packages/lint-config/architecture-limits.json',
      'packages/lint-config/fixtures/contour/no-unsanctioned-disable/bad/disable-self.ts',
      'apps/money-tracker/src/proxy.ts',
      'scripts/check-fixtures.mjs',
      'commitlint.config.ts',
    ])('runs arch-contour when %s changes', (path) => {
      expect(getJobDecision([path]).jobs[JOB.ARCH_CONTOUR]).toEqual({ run: true, reason: path });
    });

    it('runs the code jobs, not e2e, for a change in the lint-config package only', () => {
      const actual = getJobDecision([
        'packages/lint-config/rules/registry.mjs',
        'packages/lint-config/configs/architecture.json',
      ]);

      expect(getRunningJobList(actual)).toEqual(ANY_CODE_JOB_LIST);
    });

    it.each([
      'apps/money-tracker/src/proxy.ts',
      'packages/stylelint-config/index.js',
      'packages/lint-config-next/index.mjs',
      'pnpm-lock.yaml',
    ])('runs e2e when %s changes together with the lint-config package', (path) => {
      const actual = getJobDecision(['packages/lint-config/rules/registry.mjs', path]);

      expect(actual.jobs[JOB.E2E]).toEqual({ run: true, reason: path });
    });

    it('skips arch-contour for a docs-only change, also inside the lint-config package', () => {
      const actual = getJobDecision([
        'packages/lint-config/AGENTS.md',
        'docs/modernization/decisions.md',
      ]);

      expect(actual.jobs[JOB.ARCH_CONTOUR].run).toBe(false);
    });
  });

  describe('unknown, mixed and edge-case paths', () => {
    it('runs everything for a root file it does not know', () => {
      const actual = getJobDecision(['brand-new.config.json']);

      expect(actual.runEverything).toBe(true);
    });

    it('takes the union for a mixed change', () => {
      const actual = getJobDecision([
        'docs/modernization/decisions.md',
        'apps/money-tracker/messages/en.json',
        'apps/api/src/app/app.module.ts',
        'packages/ui/src/styles/tokens.scss',
      ]);

      expect(getRunningJobList(actual)).toEqual(JOB_LIST);
      expect(actual.runEverything).toBe(false);
    });

    it('does not treat a Markdown file inside an app as an app change', () => {
      const actual = getJobDecision(['apps/api/README.md']);

      expect(getRunningJobList(actual)).toEqual(ALWAYS_JOB_LIST);
    });

    it('treats MDX and nested package manifests as code', () => {
      expect(getJobDecision(['packages/ui/src/Intro.mdx']).jobs[JOB.BUILD].run).toBe(true);
      expect(getJobDecision(['apps/api/package.json']).jobs[JOB.CLIENT_DRIFT].run).toBe(true);
    });

    it('ignores blank entries', () => {
      expect(getRunningJobList(getJobDecision(['', '  ']))).toEqual(ALWAYS_JOB_LIST);
    });
  });
});

describe('prepareFullRunDecision', () => {
  it('turns every job on', () => {
    const actual = prepareFullRunDecision();

    expect(getRunningJobList(actual)).toEqual(JOB_LIST);
    expect(actual.jobs[JOB.E2E].reason).toBe(REASON.FORCED);
  });
});

describe('mergeJobDecisionList', () => {
  it('runs a job when any decision needs it', () => {
    const actual = mergeJobDecisionList([
      getJobDecision(['docs/a.md']),
      getJobDecision(['apps/api/src/main.ts']),
    ]);

    expect(actual.jobs[JOB.E2E]).toEqual({ run: true, reason: 'apps/api/src/main.ts' });
    expect(actual.jobs[JOB.I18N_PARITY].run).toBe(false);
  });

  it('runs nothing for an empty list', () => {
    expect(getRunningJobList(mergeJobDecisionList([]))).toEqual([]);
  });
});

describe('formatGithubOutput', () => {
  it('writes one name=value line per job', () => {
    const actual = formatGithubOutput(getJobDecision(['docs/a.md']));

    expect(actual).toContain('fmt-check=true\n');
    expect(actual).toContain('e2e=false\n');
    expect(actual.trim().split('\n')).toHaveLength(JOB_LIST.length);
  });
});
