import { describe, expect, it } from 'vitest';

import { getAuthErrorMessageKey } from './get-auth-error-message-key';

describe('getAuthErrorMessageKey', () => {
  it('maps invalid credentials to the invalidCredentials key', () => {
    expect(getAuthErrorMessageKey('INVALID_EMAIL_OR_PASSWORD')).toBe('invalidCredentials');
  });

  it('maps an existing user to the userExists key', () => {
    expect(getAuthErrorMessageKey('USER_ALREADY_EXISTS')).toBe('userExists');
  });

  it('maps the sign-up duplicate-email code of better-auth 1.7 to the userExists key', () => {
    expect(getAuthErrorMessageKey('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')).toBe('userExists');
  });

  it('maps a wrong current password to the invalidCurrentPassword key', () => {
    expect(getAuthErrorMessageKey('INVALID_PASSWORD')).toBe('invalidCurrentPassword');
  });

  it('maps a too-short new password to the shared passwordMinLength key', () => {
    expect(getAuthErrorMessageKey('PASSWORD_TOO_SHORT')).toBe('passwordMinLength');
  });

  it('maps a rate limit to the rateLimited key', () => {
    expect(getAuthErrorMessageKey('TOO_MANY_REQUESTS')).toBe('rateLimited');
  });

  it.each(['UNKNOWN', 'SOME_UNKNOWN_CODE'])('falls back to the generic key for %s', (code) => {
    expect(getAuthErrorMessageKey(code)).toBe('generic');
  });
});
