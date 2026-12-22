export interface ServerSession {
  clearSessionCookies: () => Promise<void>;
}
