import { createConsoleErrorReporter } from '@supertool/adapter-error-reporter/src/create-console-error-reporter';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

export const createErrorReporter = (): ErrorReporter => createConsoleErrorReporter();
