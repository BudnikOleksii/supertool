import type { NextRequest } from 'next/server';

export const checkSessionCookie = (request: NextRequest) => request.cookies.has('session');
