import { getContextLocation, UNIT } from '../support/frontend-location.mjs';
import { checkIsGlobalReference, checkIsModuleOf, getStringValue } from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/console';

const ERROR_REPORTER_ADAPTER = 'error-reporter';
const CONSOLE_NAME = 'console';
const CONSOLE_MODULE_LIST = ['console', 'node:console'];
const MESSAGE =
  'console is used only in @supertool/adapter-error-reporter and in scripts (T-46). Report through the ErrorReporter port.';

export const checkMayUseConsole = (location) =>
  location.unit === UNIT.ADAPTER && location.name === ERROR_REPORTER_ADAPTER;

const checkIsConsoleModule = (source) =>
  CONSOLE_MODULE_LIST.some((moduleName) => checkIsModuleOf(source, moduleName));

export const consoleRule = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids console outside adapter-error-reporter.' },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined || checkMayUseConsole(location)) {
      return {};
    }

    const report = (node) => context.report({ message: MESSAGE, node });

    return {
      MemberExpression(node) {
        if (checkIsGlobalReference(node.object, CONSOLE_NAME)) {
          report(node);
        }
      },
      VariableDeclarator(node) {
        if (node.init !== null && checkIsGlobalReference(node.init, CONSOLE_NAME)) {
          report(node);
        }
      },
      ImportDeclaration(node) {
        if (checkIsConsoleModule(getStringValue(node.source) ?? '')) {
          report(node);
        }
      },
    };
  },
};
