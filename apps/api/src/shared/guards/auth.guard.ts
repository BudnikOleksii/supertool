import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { IncomingHttpHeaders } from 'node:http';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';

import { auth } from '../../auth/auth';
import { runWithAuthRequest } from '../../auth/auth-request-context';

interface RequestWithSession {
  headers: IncomingHttpHeaders;
  method: string;
  originalUrl: string;
  session?: unknown;
}

@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const session = await runWithAuthRequest(request, async () =>
      auth.api.getSession({ headers: fromNodeHeaders(request.headers) }),
    );

    if (!session) {
      throw new UnauthorizedException();
    }

    request.session = session;
    return true;
  }
}
