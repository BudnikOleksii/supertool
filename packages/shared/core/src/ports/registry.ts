import type { AuthGateway } from './auth-gateway';
import type { EnvConfig } from './env-config';
import type { ErrorReporter } from './error-reporter';
import type { ServerSession } from './server-session';

export interface ServerPorts {
  env: EnvConfig;
  errorReporter: ErrorReporter;
  session: ServerSession;
}

export interface ClientPorts {
  auth: AuthGateway;
}

export interface ProxyPorts {
  checkHasSessionCookie: (request: Request) => boolean;
}
