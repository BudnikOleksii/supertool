import { describe, expect, it } from 'vitest';

import { getSliceSegmentProblemList } from './slice-segments.mjs';

describe('getSliceSegmentProblemList', () => {
  it('accepts the segments of each layer', () => {
    [
      'packages/features/src/a/api/x.ts',
      'packages/entities/src/a/model/x.ts',
      'packages/widgets/src/a/model/x.ts',
      'packages/surfaces/src/a/lib/x.ts',
      'packages/features/src/global.d.ts',
    ].forEach((path) => {
      expect(getSliceSegmentProblemList(path)).toEqual([]);
    });
  });

  it('reports a segment the layer does not have', () => {
    expect(getSliceSegmentProblemList('packages/surfaces/src/a/model/x.ts')).toHaveLength(1);
    expect(getSliceSegmentProblemList('packages/widgets/src/a/api/x.ts')).toHaveLength(1);
    expect(getSliceSegmentProblemList('packages/features/src/a/config/x.ts')).toHaveLength(1);
  });

  it('reports files outside a segment', () => {
    expect(getSliceSegmentProblemList('packages/features/src/x.ts').at(0)).toContain('no slice');
    expect(getSliceSegmentProblemList('packages/features/src/a/x.ts').at(0)).toContain(
      'directly under the slice',
    );
  });

  it('reports every banned directory name at any depth, also in app-shell and shared (T-72)', () => {
    expect(getSliceSegmentProblemList('packages/features/src/a/ui/hooks/utils/x.ts')).toHaveLength(
      2,
    );
    expect(getSliceSegmentProblemList('packages/app-shell/src/components/x.ts')).toHaveLength(1);
    expect(
      getSliceSegmentProblemList('packages/shared/ui/src/components/button/Button.tsx'),
    ).toHaveLength(1);
    expect(getSliceSegmentProblemList('packages/shared/core/src/primitives/money/a.ts')).toEqual(
      [],
    );
  });

  it('ignores files outside the checked packages, the legacy packages/ui included', () => {
    expect(getSliceSegmentProblemList('packages/ui/src/components/x.ts')).toEqual([]);
    expect(getSliceSegmentProblemList('apps/money-tracker/src/components/x.ts')).toEqual([]);
  });
});
