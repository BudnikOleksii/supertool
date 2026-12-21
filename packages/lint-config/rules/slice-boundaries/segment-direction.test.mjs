import { describe, expect, it } from 'vitest';

import { getSegmentDirectionProblem } from './segment-direction.mjs';

const SLICE = 'packages/features/src/transactions-export';

const check = (fromSegment, specifier) =>
  getSegmentDirectionProblem({ repoPath: `${SLICE}/${fromSegment}/a.ts`, specifier });

describe('getSegmentDirectionProblem', () => {
  it('accepts ui → api → model → lib and the own segment', () => {
    expect(check('ui', '../api/x')).toBeUndefined();
    expect(check('ui', '../lib/x')).toBeUndefined();
    expect(check('api', '../model/x')).toBeUndefined();
    expect(check('model', '../lib/x')).toBeUndefined();
    expect(check('model', './x')).toBeUndefined();
  });

  it('reports every import against the direction, by relative path and by package', () => {
    expect(check('model', '../ui/x')).toBeDefined();
    expect(check('model', '../api/x')).toBeDefined();
    expect(check('lib', '../model/x')).toBeDefined();
    expect(check('api', '../ui/x')).toBeDefined();
    expect(check('model', '@supertool/features/src/transactions-export/ui/X')).toBeDefined();
  });

  it('ignores other slices', () => {
    expect(check('model', '@supertool/entities/src/period/ui/X')).toBeUndefined();
  });
});
