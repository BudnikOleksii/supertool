import { getSessionCookie } from 'better-auth/cookies';

export const checkHasSession = (request: Request) => getSessionCookie(request) !== null;
