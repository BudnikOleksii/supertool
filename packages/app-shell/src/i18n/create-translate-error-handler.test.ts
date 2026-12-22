import { IntlError, IntlErrorCode } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { createTranslateErrorHandler } from './create-translate-error-handler';

describe('createTranslateErrorHandler', () => {
  it('reports the error of next-intl, marked as a translation problem', () => {
    const report = vi.fn();
    const error = new IntlError(IntlErrorCode.MISSING_MESSAGE, 'signInPage.title (en)');

    createTranslateErrorHandler({ report })(error);

    expect(report).toHaveBeenCalledExactlyOnceWith(error, { scope: 'translation' });
  });
});
