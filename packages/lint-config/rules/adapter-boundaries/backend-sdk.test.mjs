import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { getModuleProblem } from '../support/module-allow-list.mjs';
import {
  BACKEND_SDK_MODULE_RULE_LIST,
  checkIsApiUrlText,
  checkIsBackendSdkSource,
  checkIsGeneratorConfig,
} from './backend-sdk.mjs';

describe('checkIsBackendSdkSource', () => {
  it('matches @hey-api, the generated SDK and the generated runtime', () => {
    [
      '@hey-api/client-fetch',
      '@supertool/adapter-backend-api/src/generated/sdk.gen',
      '@supertool/adapter-backend-api/src/generated/client/index',
      './sdk.gen',
      '../generated/client.gen.ts',
    ].forEach((source) => {
      expect(checkIsBackendSdkSource(source)).toBe(true);
    });
  });

  it('does not match the generated types or unrelated modules', () => {
    [
      '@supertool/adapter-backend-api/src/generated/types.gen',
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

describe('checkIsGeneratorConfig', () => {
  it('matches openapi-ts.config.* at a package root', () => {
    [
      'packages/adapters/backend-api/openapi-ts.config.ts',
      'packages/shared/core/openapi-ts.config.mts',
      'apps/money-tracker/openapi-ts.config.mjs',
      'packages/adapters/backend-api/openapi-ts.config.cts',
      'packages/features/openapi-ts.config.js',
    ].forEach((file) => {
      expect(checkIsGeneratorConfig(getFrontendLocation(file))).toBe(true);
    });
  });

  it('does not match a config below the root, another name or another extension', () => {
    [
      'packages/adapters/backend-api/src/openapi-ts.config.ts',
      'packages/features/src/profile/api/openapi-ts.config.ts',
      'packages/widgets/openapi.config.ts',
      'packages/widgets/my-openapi-ts.config.ts',
      'packages/widgets/openapi-ts.config.tsx',
    ].forEach((file) => {
      expect(checkIsGeneratorConfig(getFrontendLocation(file))).toBe(false);
    });
  });
});

describe('BACKEND_SDK_MODULE_RULE_LIST in the generator config', () => {
  const CONFIG_FILE = 'packages/widgets/openapi-ts.config.ts';
  const check = (source, file = CONFIG_FILE) =>
    getModuleProblem({
      source,
      location: getFrontendLocation(file),
      moduleRuleList: BACKEND_SDK_MODULE_RULE_LIST,
    });

  it('allows @hey-api/* in openapi-ts.config.* at a package root', () => {
    expect(check('@hey-api/openapi-ts')).toBeUndefined();
    expect(check('@hey-api/client-fetch')).toBeUndefined();
  });

  it('still forbids the generated SDK and runtime there', () => {
    expect(check('./src/generated/sdk.gen')).toContain('adapter-backend-api');
    expect(check('./src/generated/client/index')).toContain('adapter-backend-api');
  });

  it('still forbids @hey-api/* in a config file of another name or place', () => {
    expect(check('@hey-api/openapi-ts', 'packages/widgets/vite.config.ts')).toContain('T-76');
    expect(check('@hey-api/openapi-ts', 'packages/widgets/src/openapi-ts.config.ts')).toBeDefined();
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
