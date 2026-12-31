import { createProxy } from '@supertool/app-shell/src/proxy/create-proxy';

export default createProxy({ publicPathList: [] });

export const config = {
  // oxlint-disable-next-line unicorn/prefer-string-raw -- Next.js reads config.matcher by static analysis and accepts only plain string literals
  matcher: '/((?!api|_next|.*\\..*).*)',
};
