import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { getModuleProblem } from '../support/module-allow-list.mjs';
import {
  BACKEND_SDK_MODULE_RULE_LIST,
  checkIsApiUrlText,
  checkIsBackendSdkSource,
} from './backend-sdk.mjs';

describe('checkIsBackendSdkSource', () => {
  it('matches @hey-api, the generated SDK and the generated runtime', () => {
    [
      '@hey-api/client-fetch',
      '@supertool/shared/generated/sdk.gen',
      '@supertool/shared/generated/client/index',
      './sdk.gen',
      '../generated/client.gen.ts',
    ].forEach((source) => {
      expect(checkIsBackendSdkSource(source)).toBe(true);
    });
  });

  it('does not match the generated types or unrelated modules', () => {
    [
      '@supertool/shared/generated/types.gen',
      '@supertool/core/src/api-contract/types.gen',
      'react',
    ].forEach((source) => {
      expect(checkIsBackendSdkSource(source)).toBe(false);
    });
  });
});

describe('BACKEND_SDK_MODULE_RULE_LIST', () => {
  it('allows the SDK in adapter-backend-api only', () => {
    const check = (file) =>
      getModuleProblem({
        source: '@hey-api/client-fetch',
        location: getFrontendLocation(file),
        moduleRuleList: BACKEND_SDK_MODULE_RULE_LIST,
      });

    expect(check('packages/adapters/backend-api/src/create-client.ts')).toBeUndefined();
    expect(check('packages/adapters/auth/src/create-client.ts')).toContain('adapter-backend-api');
  });
});

describe('checkIsApiUrlText', () => {
  it('matches a path to /api/ in a literal or in the static parts of a template', () => {
    expect(checkIsApiUrlText('/api/transactions')).toBe(true);
    expect(checkIsApiUrlText('http://localhost:3001/api')).toBe(true);
    expect(checkIsApiUrlText('\u0000/api/users/\u0000')).toBe(true);
  });

  it('does not match other URLs or an unknown argument', () => {
    expect(checkIsApiUrlText('https://status.example.com/health')).toBe(false);
    expect(checkIsApiUrlText('/apiary')).toBe(false);
    expect(checkIsApiUrlText(undefined)).toBe(false);
  });
});
