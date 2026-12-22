import { expect, it } from 'vitest';

import { formatRow } from './format-row';

it('formats a row', () => {
  expect(formatRow('a')).toBe('a');
});
