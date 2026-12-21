import { checkIsAppShellArea, getContextLocation } from '../support/frontend-location.mjs';
import { prepareModuleAllowListVisitor } from '../support/module-allow-list.mjs';
import {
  checkIsGlobalReference,
  combineVisitors,
  getPatternKeyNameList,
  getPropertyName,
} from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/cookies';

const COOKIE_PROPERTY = 'cookie';
const DOCUMENT_NAME = 'document';
const DOCUMENT_COOKIE_MESSAGE =
  'document.cookie is not used anywhere: the session cookie belongs to @supertool/adapter-auth, and there is no cookie port.';

export const COOKIES_MODULE_RULE_LIST = [
  {
    match: (source) => source === 'next/headers',
    allowed: (location) => checkIsAppShellArea(location, 'composition'),
    where: 'packages/app-shell/src/composition (§6); a slice gets what it needs from the ports',
  },
];

export const cookies = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Forbids document.cookie, and next/headers outside the app-shell composition.',
    },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined) {
      return {};
    }

    const report = (node) => context.report({ message: DOCUMENT_COOKIE_MESSAGE, node });

    return combineVisitors(
      prepareModuleAllowListVisitor({
        context,
        location,
        moduleRuleList: COOKIES_MODULE_RULE_LIST,
      }),
      {
        MemberExpression(node) {
          if (
            getPropertyName(node) === COOKIE_PROPERTY &&
            checkIsGlobalReference(node.object, DOCUMENT_NAME)
          ) {
            report(node);
          }
        },
        VariableDeclarator(node) {
          if (
            node.init !== null &&
            checkIsGlobalReference(node.init, DOCUMENT_NAME) &&
            getPatternKeyNameList(node.id).includes(COOKIE_PROPERTY)
          ) {
            report(node);
          }
        },
      },
    );
  },
};
