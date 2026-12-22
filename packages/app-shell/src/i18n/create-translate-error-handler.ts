import type { IntlError } from 'next-intl';

import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

export const createTranslateErrorHandler =
  (errorReporter: ErrorReporter) =>
  (error: IntlError): void => {
    errorReporter.report(error, { scope: 'translation' });
  };
