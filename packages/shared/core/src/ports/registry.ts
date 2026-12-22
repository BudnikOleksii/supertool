import type { EnvConfig } from './env-config';
import type { ErrorReporter } from './error-reporter';

export interface ServerPorts {
  env: EnvConfig;
  errorReporter: ErrorReporter;
}
