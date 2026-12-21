import { UNIT } from '../support/frontend-location.mjs';
import { prepareModuleAllowListRule } from '../support/module-allow-list.mjs';
import { checkIsModuleOf } from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/auth-sdk';

const AUTH_ADAPTER = 'auth';
const AUTH_PACKAGE_LIST = ['better-auth', '@better-auth'];

export const AUTH_SDK_MODULE_RULE_LIST = [
  {
    match: (source) =>
      AUTH_PACKAGE_LIST.some((packageName) => checkIsModuleOf(source, packageName)),
    allowed: (location) => location.unit === UNIT.ADAPTER && location.name === AUTH_ADAPTER,
    where:
      '@supertool/adapter-auth; elsewhere use the AuthGateway or ServerSession port, or the session-cookie check of the proxy ports',
  },
];

export const authSdk = prepareModuleAllowListRule({
  description: 'Forbids every better-auth entry outside adapter-auth.',
  moduleRuleList: AUTH_SDK_MODULE_RULE_LIST,
});
