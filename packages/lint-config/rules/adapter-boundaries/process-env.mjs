import { getContextLocation, UNIT } from '../support/frontend-location.mjs';
import {
  checkIsGlobalReference,
  getPatternKeyNameList,
  getPropertyName,
  getStringValue,
} from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/process-env';

const ENV_ADAPTER = 'env';
const ENV_PROPERTY = 'env';
const PROCESS_MODULE_LIST = ['process', 'node:process'];
const MESSAGE =
  'process.env is read only in @supertool/adapter-env and in root-level *.config.ts files (T-48). Take the value from the EnvConfig port.';

export const checkMayReadEnv = (location) =>
  (location.unit === UNIT.ADAPTER && location.name === ENV_ADAPTER) || location.rootConfig;

const checkIsImportMeta = (node) =>
  node?.type === 'MetaProperty' && node.meta.name === 'import' && node.property.name === 'meta';

const checkIsEnvHolder = (node) =>
  node !== null && (checkIsGlobalReference(node, 'process') || checkIsImportMeta(node));

const getImportedName = (specifier) =>
  specifier.type === 'ImportSpecifier'
    ? (specifier.imported.name ?? specifier.imported.value)
    : undefined;

export const processEnv = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids process.env outside adapter-env and root-level config files.' },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined || checkMayReadEnv(location)) {
      return {};
    }

    const report = (node) => context.report({ message: MESSAGE, node });

    return {
      MemberExpression(node) {
        if (getPropertyName(node) === ENV_PROPERTY && checkIsEnvHolder(node.object)) {
          report(node);
        }
      },
      VariableDeclarator(node) {
        if (checkIsEnvHolder(node.init) && getPatternKeyNameList(node.id).includes(ENV_PROPERTY)) {
          report(node);
        }
      },
      ImportDeclaration(node) {
        if (
          PROCESS_MODULE_LIST.includes(getStringValue(node.source)) &&
          node.specifiers.some((specifier) => getImportedName(specifier) === ENV_PROPERTY)
        ) {
          report(node);
        }
      },
    };
  },
};
