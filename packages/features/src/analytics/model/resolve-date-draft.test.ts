import { describe, expect, it } from 'vitest';

import { resolveDateDraft } from './resolve-date-draft';

const BOUNDS = { min: '2000-01-01', max: '2025-02-28' };

describe('resolveDateDraft', () => {
  it.each(['2000-01-01', '2024-12-01', '2025-02-28'])(
    'applies %s, a date in the bounds',
    (value) => {
      expect(resolveDateDraft({ ...BOUNDS, value, isPartial: false })).toBe('apply');
    },
  );

  it.each(['0002-12-01', '0020-12-01', '0202-12-01', '2025-03-01', '2024-02-30'])(
    'waits at %s',
    (value) => {
      expect(resolveDateDraft({ ...BOUNDS, value, isPartial: false })).toBe('wait');
    },
  );

  it('tells a cleared field from a half-typed one', () => {
    expect(resolveDateDraft({ ...BOUNDS, value: '', isPartial: false })).toBe('reset');
    expect(resolveDateDraft({ ...BOUNDS, value: '', isPartial: true })).toBe('wait');
  });
});
