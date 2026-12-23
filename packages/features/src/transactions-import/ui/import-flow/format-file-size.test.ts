import { describe, expect, it } from 'vitest';

import { formatFileSize } from './format-file-size';

describe('formatFileSize', () => {
  it.each([
    { sizeBytes: 367, locale: 'en', text: '367 bytes' },
    { sizeBytes: 1000, locale: 'en', text: '1 kB' },
    { sizeBytes: 1_500_000, locale: 'en', text: '1.5 MB' },
    { sizeBytes: 5_242_880, locale: 'en', text: '5.2 MB' },
    { sizeBytes: 5_242_880, locale: 'uk', text: '5,2 МБ' },
  ])('shows $sizeBytes bytes in $locale as $text', ({ sizeBytes, locale, text }) => {
    expect(formatFileSize(sizeBytes, locale)).toBe(text);
  });
});
