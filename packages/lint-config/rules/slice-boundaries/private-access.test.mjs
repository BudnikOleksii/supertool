import { describe, expect, it } from 'vitest';

import { getPrivateAccessProblem } from './private-access.mjs';

const SEGMENT = 'packages/features/src/transactions-export/ui';
const OWNED = './export-menu/use-export-menu';

const check = ({
  file,
  specifier = OWNED,
  fileNameList = ['ExportMenu.tsx', 'ExportButton.tsx'],
}) =>
  getPrivateAccessProblem({
    repoPath: `${SEGMENT}/${file}`,
    specifier,
    listSegmentFileNames: () => fileNameList,
  });

describe('getPrivateAccessProblem', () => {
  it('lets the owner, its test and the directory itself import the private directory', () => {
    expect(check({ file: 'ExportMenu.tsx' })).toBeUndefined();
    expect(check({ file: 'ExportMenu.test.tsx' })).toBeUndefined();
    expect(check({ file: 'export-menu/a.ts', specifier: './use-export-menu' })).toBeUndefined();
  });

  it('reports another public file of the segment', () => {
    expect(check({ file: 'ExportButton.tsx' })).toContain('ui/export-menu/');
  });

  it('lets every file of the segment use a directory that has no owner file', () => {
    expect(
      check({ file: 'ExportButton.tsx', specifier: './file-name/format-file-name' }),
    ).toBeUndefined();
  });

  it('reports another segment reaching into a segment directory', () => {
    expect(
      getPrivateAccessProblem({
        repoPath: 'packages/features/src/transactions-export/model/a.ts',
        specifier: '../ui/file-name/format-file-name',
        listSegmentFileNames: () => ['ExportMenu.tsx'],
      }),
    ).toContain('the ui segment');
  });

  it('ignores public files', () => {
    expect(check({ file: 'ExportButton.tsx', specifier: './ExportMenu' })).toBeUndefined();
  });
});
