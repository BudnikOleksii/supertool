import { getContextLocation, UNIT } from '../support/frontend-location.mjs';
import { prepareModuleAllowListVisitor } from '../support/module-allow-list.mjs';
import { checkIsGlobalReference, checkIsModuleOf, combineVisitors } from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/backend-sdk';

const BACKEND_ADAPTER = 'backend-api';
const HEY_API_SCOPE = '@hey-api';
const GENERATED_FILE_PATTERN = /(?:^|\/)(?:sdk|client)\.gen(?:\.[cm]?[jt]s)?$/u;
const GENERATED_RUNTIME_PATTERN =
  /(?:^|\/)generated\/(?:client|core|sdk\.gen|client\.gen)(?:\/|\.|$)/u;
const API_PATH_PATTERN = /\/api(?:[/?]|$)/u;
const FETCH_NAME = 'fetch';
const RAW_FETCH_MESSAGE =
  'A raw fetch to /api/ bypasses the generated client. Call the BackendApi port; only @supertool/adapter-backend-api talks to the API.';

export const checkIsBackendSdkSource = (source) =>
  checkIsModuleOf(source, HEY_API_SCOPE) ||
  GENERATED_FILE_PATTERN.test(source) ||
  GENERATED_RUNTIME_PATTERN.test(source);

export const BACKEND_SDK_MODULE_RULE_LIST = [
  {
    match: checkIsBackendSdkSource,
    allowed: (location) => location.unit === UNIT.ADAPTER && location.name === BACKEND_ADAPTER,
    where:
      '@supertool/adapter-backend-api (T-16); elsewhere call the BackendApi port and import the types from @supertool/core/src/api-contract',
  },
];

const getStaticText = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  if (node?.type === 'TemplateLiteral') {
    return node.quasis.map((quasi) => quasi.value.cooked).join('\u0000');
  }

  return undefined;
};

export const checkIsApiUrlText = (text) =>
  text !== undefined && text.split('\u0000').some((part) => API_PATH_PATTERN.test(part));

const checkIsFetchCallee = (callee) => checkIsGlobalReference(callee, FETCH_NAME);

export const backendSdk = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids the generated SDK and @hey-api/* outside adapter-backend-api, and raw fetch calls to /api/.',
    },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined) {
      return {};
    }

    return combineVisitors(
      prepareModuleAllowListVisitor({
        context,
        location,
        moduleRuleList: BACKEND_SDK_MODULE_RULE_LIST,
      }),
      {
        CallExpression(node) {
          if (
            checkIsFetchCallee(node.callee) &&
            checkIsApiUrlText(getStaticText(node.arguments.at(0)))
          ) {
            context.report({ message: RAW_FETCH_MESSAGE, node });
          }
        },
      },
    );
  },
};
