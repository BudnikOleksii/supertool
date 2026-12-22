import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

export const createConsoleErrorReporter = (): ErrorReporter => ({
  report: (error, context) => {
    globalThis.console.error(...(context === undefined ? [error] : [error, context]));
  },
});
