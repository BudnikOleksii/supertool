import { describe, expect, it } from 'vitest';

import { getArchitectureVerdict, runRepoCheckList } from './architecture-check.mjs';

const APP = 'apps/money-tracker';
const RULE = 'contour/no-unsanctioned-disable';
const CONFIG = { rules: { [RULE]: 'error' } };
const REPO_CHECK = 'package-boundaries/unclassified-package';
const REPO_VIOLATION = { file: `${APP}/package.json`, ruleId: REPO_CHECK, message: 'no type' };
const VIOLATION = { file: `${APP}/src/proxy.ts`, ruleId: RULE, message: 'Line 1: no' };

const decide = ({
  limits = {},
  violationList = [],
  unexpectedList = [],
  fileCount = 10,
  config = CONFIG,
}) =>
  getArchitectureVerdict({
    config,
    limits,
    lintResult: { violationList, unexpectedList, fileCount },
    checkIsPackage: (directory) => directory === APP,
    ruleIdList: [RULE],
    repoCheckIdList: [REPO_CHECK],
  });

describe('getArchitectureVerdict', () => {
  it('passes with no violations and no limits', () => {
    expect(decide({}).problemList).toEqual([]);
  });

  it('passes when the count equals the limit', () => {
    const actual = decide({
      limits: { [APP]: { [RULE]: 2 } },
      violationList: [VIOLATION, VIOLATION],
    });

    expect(actual.problemList).toEqual([]);
    expect(actual.counts).toEqual({ [APP]: { [RULE]: 2 } });
  });

  it('fails above the limit and lists the violations of that package and rule', () => {
    const actual = decide({
      limits: { [APP]: { [RULE]: 1 } },
      violationList: [VIOLATION, VIOLATION],
    });

    expect(actual.problemList).toHaveLength(1);
    expect(actual.grownViolationList).toHaveLength(2);
  });

  it('fails for a violation without a limit', () => {
    expect(decide({ violationList: [VIOLATION] }).problemList).toHaveLength(1);
  });

  it('fails below the limit', () => {
    const actual = decide({ limits: { [APP]: { [RULE]: 2 } }, violationList: [VIOLATION] });

    expect(actual.problemList).toHaveLength(1);
    expect(actual.grownViolationList).toEqual([]);
  });

  it('fails for a limit of an unknown package or rule', () => {
    expect(decide({ limits: { 'apps/gone': { [RULE]: 1 } } }).problemList).toHaveLength(1);
    expect(decide({ limits: { [APP]: { 'contour/gone': 1 } } }).problemList).toHaveLength(1);
  });

  it('fails when oxlint linted no files', () => {
    expect(decide({ fileCount: 0 }).problemList).toHaveLength(1);
  });

  it('fails for a diagnostic that is not of an architecture rule', () => {
    const actual = decide({ unexpectedList: [{ file: 'a.ts', message: 'Unexpected token' }] });

    expect(actual.problemList).toHaveLength(1);
  });

  it('fails when the config lowers a rule', () => {
    expect(decide({ config: { rules: { [RULE]: 'warn' } } }).problemList).toHaveLength(1);
  });
});

describe('the package checks that run over the repo', () => {
  it('count against a limit like a lint rule, without a config entry', () => {
    const actual = decide({
      limits: { [APP]: { [REPO_CHECK]: 1 } },
      violationList: [REPO_VIOLATION],
    });

    expect(actual.problemList).toEqual([]);
    expect(actual.counts).toEqual({ [APP]: { [REPO_CHECK]: 1 } });
  });

  it('fail without a limit', () => {
    expect(decide({ violationList: [REPO_VIOLATION] }).problemList).toHaveLength(1);
  });

  it('turn every finding into a violation of the check', () => {
    const repoCheckList = [
      { id: REPO_CHECK, checkRepo: ({ repoRoot }) => [{ file: `${repoRoot}/a`, message: 'm' }] },
    ];

    expect(runRepoCheckList({ repoCheckList, repoRoot: 'r' })).toEqual([
      { ruleId: REPO_CHECK, file: 'r/a', message: 'm' },
    ]);
  });
});
