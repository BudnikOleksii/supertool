const COOKIE_HEADER = 'Cookie';
const INVALID_COOKIE_MESSAGE = 'The request cookies cannot be sent to the API';

export const setCookieHeader = (request: Request, cookieHeader: string): Request => {
  try {
    request.headers.set(COOKIE_HEADER, cookieHeader);
  } catch {
    throw new TypeError(INVALID_COOKIE_MESSAGE);
  }

  return request;
};
