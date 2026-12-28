import type { AuthGateway } from './auth-gateway';
import type { BackendApi } from './backend-api';
import type { EnvConfig } from './env-config';
import type { ErrorReporter } from './error-reporter';
import type { ServerSession } from './server-session';

export interface ServerPorts {
  backendApi: BackendApi;
  env: EnvConfig;
  errorReporter: ErrorReporter;
  session: ServerSession;
}

export interface ClientPorts {
  auth: AuthGateway;
  errorReporter: ErrorReporter;
}

export interface ProxyPorts {
  checkHasSessionCookie: (request: Request) => boolean;
}
