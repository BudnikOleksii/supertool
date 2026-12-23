import { inferAdditionalFields } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import { AppError, UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';
import type { AuthGateway, AuthResult } from '@supertool/core/src/ports/auth-gateway';
import type { ErrorReporter } from '@supertool/core/src/ports/error-reporter';

const ERROR_SCOPE = 'auth';

interface AuthClientError {
  code?: string | undefined;
  status: number;
}

interface AuthClientResponse {
  error: AuthClientError | null;
}

interface AuthRequest {
  operation: string;
  send: () => Promise<AuthClientResponse>;
}

interface AuthGatewayParams {
  errorReporter: ErrorReporter;
}

const getAuthErrorCode = ({ code, status }: AuthClientError): string =>
  status === HTTP_STATUS_CODE.TooManyRequests
    ? ErrorCode.TooManyRequests
    : (code ?? UNKNOWN_ERROR_CODE);

export const createAuthGateway = ({ errorReporter }: AuthGatewayParams): AuthGateway => {
  const authClient = createAuthClient({
    basePath: '/api/v1/auth',
    plugins: [
      inferAdditionalFields({
        user: {
          firstName: { type: 'string', required: true },
          lastName: { type: 'string', required: false },
          locale: { type: 'string', required: false, returned: false },
        },
      }),
    ],
  });

  const fetchAuthResult = async ({ operation, send }: AuthRequest): Promise<AuthResult> => {
    try {
      const { error } = await send();

      return error === null ? { ok: true } : { ok: false, code: getAuthErrorCode(error) };
    } catch (error) {
      errorReporter.report(error, { scope: ERROR_SCOPE, operation });

      return { ok: false, code: UNKNOWN_ERROR_CODE };
    }
  };

  return {
    signIn: (input) =>
      fetchAuthResult({ operation: 'sign-in', send: () => authClient.signIn.email(input) }),
    signUp: (input) =>
      fetchAuthResult({ operation: 'sign-up', send: () => authClient.signUp.email(input) }),
    changePassword: (input) =>
      fetchAuthResult({
        operation: 'change-password',
        send: () => authClient.changePassword(input),
      }),
    signOut: async () => {
      try {
        const { error } = await authClient.signOut();

        if (error !== null) {
          throw new AppError({
            code: UNKNOWN_ERROR_CODE,
            message: `Sign-out failed: ${getAuthErrorCode(error)}`,
            statusCode: error.status,
          });
        }
      } catch (error) {
        errorReporter.report(error, { scope: ERROR_SCOPE, operation: 'sign-out' });
      }
    },
  };
};
