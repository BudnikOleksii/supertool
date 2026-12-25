import {
  checkIsGlobalReference,
  getPatternKeyNameList,
  getPropertyName,
  getStringValue,
} from './visitor.mjs';

const ENV_PROPERTY = 'env';
const PROCESS_MODULE_LIST = ['process', 'node:process'];

const checkIsImportMeta = (node) =>
  node?.type === 'MetaProperty' && node.meta.name === 'import' && node.property.name === 'meta';

const checkIsEnvHolder = (node) =>
  node !== null && (checkIsGlobalReference(node, 'process') || checkIsImportMeta(node));

const getImportedName = (specifier) =>
  specifier.type === 'ImportSpecifier'
    ? (specifier.imported.name ?? specifier.imported.value)
    : undefined;

export const prepareEnvReadVisitor = (onRead) => ({
  MemberExpression(node) {
    if (getPropertyName(node) === ENV_PROPERTY && checkIsEnvHolder(node.object)) {
      onRead(node);
    }
  },
  VariableDeclarator(node) {
    if (checkIsEnvHolder(node.init) && getPatternKeyNameList(node.id).includes(ENV_PROPERTY)) {
      onRead(node);
    }
  },
  ImportDeclaration(node) {
    if (
      PROCESS_MODULE_LIST.includes(getStringValue(node.source)) &&
      node.specifiers.some((specifier) => getImportedName(specifier) === ENV_PROPERTY)
    ) {
      onRead(node);
    }
  },
});
