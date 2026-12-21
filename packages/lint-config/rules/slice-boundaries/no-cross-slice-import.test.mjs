import { describe, expect, it } from 'vitest';

import { getCrossSliceProblem } from './no-cross-slice-import.mjs';

const FEATURE_FILE = 'packages/features/src/transactions-list/ui/TransactionCard.tsx';

describe('getCrossSliceProblem', () => {
  it('reports another slice of the same layer, by package and by relative path', () => {
    expect(
      getCrossSliceProblem({
        repoPath: FEATURE_FILE,
        specifier: '@supertool/features/src/bulk-delete/ui/SelectCheckbox',
      }),
    ).toContain('"bulk-delete"');
    expect(
      getCrossSliceProblem({ repoPath: FEATURE_FILE, specifier: '../../bulk-delete/ui/X' }),
    ).toBeDefined();
  });

  it('accepts the own slice, a lower layer and an external package', () => {
    ['../model/x', './y', '@supertool/entities/src/period/model/x', 'react'].forEach(
      (specifier) => {
        expect(getCrossSliceProblem({ repoPath: FEATURE_FILE, specifier })).toBeUndefined();
      },
    );
  });

  it('ignores files outside a slice', () => {
    expect(
      getCrossSliceProblem({
        repoPath: 'apps/money-tracker/src/a.ts',
        specifier: '@supertool/features/src/a/ui/A',
      }),
    ).toBeUndefined();
  });
});
