import type { NextRequest } from 'next/server';

import createMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';

import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { routing } from '@supertool/lib/src/i18n-navigation/routing';

import { createProxyPorts } from '../composition/create-proxy-ports';

const SERVER_ACTION_HEADER = 'next-action';
const AUTH_PATH_LIST: string[] = [ROUTES.signIn, ROUTES.signUp];

const LOCALE_PREFIX_PATTERN = new RegExp(`^/(${LOCALE_CODE_LIST.join('|')})(?=/|$)`);

const getLocalePrefix = (pathname: string): string => {
  const [fullMatch] = LOCALE_PREFIX_PATTERN.exec(pathname) ?? [];
  return fullMatch ?? '';
};

const getPathnameWithoutLocale = (pathname: string): string =>
  pathname.replace(LOCALE_PREFIX_PATTERN, '') || '/';

const checkIsServerAction = ({ method, headers }: NextRequest): boolean =>
  method === 'POST' && headers.has(SERVER_ACTION_HEADER);

interface CreateProxyParams {
  publicPathList: string[];
}

export const createProxy = ({
  publicPathList,
}: CreateProxyParams): ((request: NextRequest) => NextResponse) => {
  const publicPathSet = new Set([...AUTH_PATH_LIST, ...publicPathList]);
  const handleI18nRouting = createMiddleware(routing);
  const { checkHasSessionCookie } = createProxyPorts();

  return (request) => {
    const { pathname } = request.nextUrl;
    const localePrefix = getLocalePrefix(pathname);
    const isPublicPath = publicPathSet.has(getPathnameWithoutLocale(pathname));
    const hasSessionCookie = checkHasSessionCookie(request);

    if (!hasSessionCookie && !isPublicPath && !checkIsServerAction(request)) {
      return NextResponse.redirect(new URL(`${localePrefix}${ROUTES.signIn}`, request.url));
    }

    return handleI18nRouting(request);
  };
};
