import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { EXIT_CODE, runMain } from './cli.mjs';
import { checkDeltaSpec, checkLivingSpec, checkSpecTree, main } from './specs.mjs';

const VALID_SPEC = `# Transactions

## Purpose
Record and browse money movements.

## Requirements

### Requirement: Create a transaction
The system SHALL store a transaction with a string amount.

#### Scenario: Valid amount
- GIVEN a signed-in user
- AND an existing category
- WHEN the user submits the amount "12.50"
- THEN the transaction is listed with the amount "12.50"

#### Scenario: Invalid amount
- GIVEN a signed-in user
- WHEN the user submits the amount "abc"
- THEN the form shows a validation error
- AND nothing is stored

### Requirement: Delete a transaction
The system SHALL remove a transaction on request.

#### Scenario: Delete
- GIVEN a stored transaction
- WHEN the user deletes it
- THEN it is no longer listed
`;

const VALID_DELTA = `## ADDED Requirements

### Requirement: Export transactions
The system SHALL export the filtered list as CSV.

#### Scenario: Export
- GIVEN two transactions
- WHEN the user exports
- THEN a CSV with two rows is downloaded

## REMOVED Requirements

### Requirement: Legacy export
`;

const temporaryDirList = [];

const createTree = (fileMap) => {
  const rootDir = mkdtempSync(join(tmpdir(), 'afk-specs-'));

  temporaryDirList.push(rootDir);

  for (const [relativePath, content] of Object.entries(fileMap)) {
    const filePath = join(rootDir, relativePath);

    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content);
  }

  return rootDir;
};

afterEach(() => {
  for (const rootDir of temporaryDirList.splice(0)) {
    rmSync(rootDir, { recursive: true, force: true });
  }
});

describe('checkLivingSpec', () => {
  it('accepts the shape of spec section 9.1', () => {
    expect(checkLivingSpec(VALID_SPEC)).toEqual([]);
  });

  it.each([
    [
      'a missing title',
      VALID_SPEC.replace('# Transactions\n', ''),
      'The file must start with a "# <Capability>" title',
    ],
    [
      'an empty purpose',
      VALID_SPEC.replace('Record and browse money movements.\n', ''),
      '"## Purpose" is missing or empty',
    ],
    ['no requirements section', '# X\n\n## Purpose\nP\n', '"## Requirements" is missing'],
    [
      'an empty requirements section',
      '# X\n\n## Purpose\nP\n\n## Requirements\n',
      '"## Requirements" needs at least one "### Requirement:"',
    ],
    [
      'a statement without SHALL',
      VALID_SPEC.replace('The system SHALL remove', 'The system removes'),
      'Requirement "Delete a transaction": the statement must use SHALL',
    ],
    [
      'a requirement without a scenario',
      `${VALID_SPEC}\n### Requirement: Orphan\nThe system SHALL exist.\n`,
      'Requirement "Orphan": needs at least one "#### Scenario:"',
    ],
    [
      'a scenario without THEN',
      VALID_SPEC.replace('- THEN it is no longer listed\n', ''),
      'Requirement "Delete a transaction", scenario "Delete": needs "- GIVEN", "- WHEN" and "- THEN" steps in that order',
    ],
    [
      'steps in the wrong order',
      VALID_SPEC.replace(
        '- GIVEN a stored transaction\n- WHEN the user deletes it',
        '- WHEN the user deletes it\n- GIVEN a stored transaction',
      ),
      'Requirement "Delete a transaction", scenario "Delete": needs "- GIVEN", "- WHEN" and "- THEN" steps in that order',
    ],
    [
      'a duplicated requirement name',
      VALID_SPEC.replace(
        '### Requirement: Delete a transaction',
        '### Requirement: Create a transaction',
      ),
      'Requirement "Create a transaction" is declared more than once',
    ],
  ])('reports %s', (_name, text, problem) => {
    expect(checkLivingSpec(text)).toContain(problem);
  });
});

describe('checkDeltaSpec', () => {
  it('accepts added requirements with scenarios and removed requirements by name', () => {
    expect(checkDeltaSpec(VALID_DELTA)).toEqual([]);
  });

  it('needs at least one delta section', () => {
    expect(checkDeltaSpec('## Requirements\n\n### Requirement: X\n')).toEqual([
      'A delta needs at least one of: "## ADDED Requirements", "## MODIFIED Requirements", "## REMOVED Requirements"',
    ]);
  });

  it('checks requirement syntax inside MODIFIED and reports an empty section', () => {
    expect(
      checkDeltaSpec(
        '## MODIFIED Requirements\n\n### Requirement: Export\nIt exports.\n\n## ADDED Requirements\n',
      ),
    ).toEqual([
      'MODIFIED Requirements: Requirement "Export": the statement must use SHALL',
      'MODIFIED Requirements: Requirement "Export": needs at least one "#### Scenario:"',
      '"## ADDED Requirements" needs at least one "### Requirement:"',
    ]);
  });
});

describe('checkSpecTree', () => {
  it('is fine with a repository that has no specs yet', () => {
    expect(checkSpecTree(createTree({ 'README.md': 'x' }))).toEqual({
      ok: true,
      specCount: 0,
      changeCount: 0,
      problemList: [],
    });
  });

  it('accepts living specs, a change with a delta and a change without behaviour change', () => {
    const rootDir = createTree({
      'docs/specs/transactions/spec.md': VALID_SPEC,
      'docs/changes/12-export-csv/tasks.md': '- [ ] export',
      'docs/changes/12-export-csv/specs/import-export/spec.md': VALID_DELTA,
      'docs/changes/13-rename-module/tasks.md': '# Tasks\n\nNo behaviour change\n\n- [ ] move',
      'docs/changes/archive/2026-12-01-old/notes.md': 'not checked, even when incomplete',
    });

    expect(checkSpecTree(rootDir)).toEqual({
      ok: true,
      specCount: 1,
      changeCount: 2,
      problemList: [],
    });
  });

  it('accepts a change folder that was written with a proposal.md', () => {
    const rootDir = createTree({
      'docs/changes/12-export-csv/proposal.md': 'Adds CSV export. Story: #12',
      'docs/changes/12-export-csv/tasks.md': '- [ ] export',
      'docs/changes/12-export-csv/specs/import-export/spec.md': VALID_DELTA,
      'docs/changes/13-rename-module/proposal.md': 'Moves files.\n\nNo behaviour change\n',
      'docs/changes/13-rename-module/tasks.md': '- [ ] move',
    });

    expect(checkSpecTree(rootDir)).toMatchObject({ ok: true, changeCount: 2, problemList: [] });
  });

  it('reports every structural problem with its file', () => {
    const rootDir = createTree({
      'docs/specs/Transactions/spec.md': VALID_SPEC,
      'docs/specs/dashboard/notes.md': 'no spec file here',
      'docs/changes/export/design.md': 'Adds CSV export.',
      'docs/changes/14-broken-delta/tasks.md': 'x',
      'docs/changes/14-broken-delta/specs/import-export/spec.md': '# nothing useful',
    });
    const result = checkSpecTree(rootDir);

    expect(result.ok).toBe(false);
    expect(result.problemList).toEqual([
      { file: 'docs/specs/Transactions', problem: 'capability names are kebab-case' },
      { file: 'docs/specs/dashboard/spec.md', problem: 'file is missing' },
      {
        file: 'docs/changes/14-broken-delta/specs/import-export/spec.md',
        problem:
          'A delta needs at least one of: "## ADDED Requirements", "## MODIFIED Requirements", "## REMOVED Requirements"',
      },
      { file: 'docs/changes/export', problem: 'change folders are named <issue>-<slug>' },
      { file: 'docs/changes/export/tasks.md', problem: 'file is missing' },
      {
        file: 'docs/changes/export',
        problem:
          'needs a delta in specs/<capability>/spec.md or the line "No behaviour change" in tasks.md',
      },
    ]);
  });
});

describe('specs.mjs command line', () => {
  it('checks this repository and exits 0', async () => {
    const { output, exitCode } = await runMain(main, ['check']);

    expect(output.problemList).toEqual([]);
    expect(exitCode).toBe(EXIT_CODE.OK);
  });

  it('exits with the usage code without the check command', async () => {
    const { exitCode } = await runMain(main, []);

    expect(exitCode).toBe(EXIT_CODE.USAGE);
  });
});
