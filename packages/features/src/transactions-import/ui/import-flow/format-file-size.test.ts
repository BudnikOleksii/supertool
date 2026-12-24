import { describe, expect, it } from 'vitest';

import { formatFileSize } from './format-file-size';

describe('formatFileSize', () => {
  it.each([
    { sizeBytes: 367, locale: 'en', text: '367\u00A0bytes' },
    { sizeBytes: 367, locale: 'uk', text: '367\u00A0байтів' },
    { sizeBytes: 1000, locale: 'en', text: '1\u00A0kB' },
    { sizeBytes: 1000, locale: 'uk', text: '1\u00A0кБ' },
    { sizeBytes: 1_500_000, locale: 'en', text: '1.5\u00A0MB' },
    { sizeBytes: 1_500_000, locale: 'uk', text: '1,5\u00A0МБ' },
    { sizeBytes: 5_242_880, locale: 'en', text: '5.2\u00A0MB' },
    { sizeBytes: 5_242_880, locale: 'uk', text: '5,2\u00A0МБ' },
  ])('shows $sizeBytes bytes in $locale as $text', ({ sizeBytes, locale, text }) => {
    expect(formatFileSize(sizeBytes, locale)).toBe(text);
  });
});
