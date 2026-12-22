import { IntlError, IntlErrorCode } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { getTranslationMessageFallback } from './get-translation-message-fallback';

describe('getTranslationMessageFallback', () => {
  it('shows the key of the message that failed', () => {
    const error = new IntlError(IntlErrorCode.MISSING_MESSAGE);

    expect(getTranslationMessageFallback({ key: 'title', error })).toBe('title');
  });
});
