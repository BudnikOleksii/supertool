import {
  checkIsGlobalReference,
  getPatternKeyNameList,
  getPropertyName,
  getStringValue,
} from './visitor.mjs';

const ENV_PROPERTY = 'env';
const DEFAULT_EXPORT = 'default';
const PROCESS_MODULE_LIST = ['process', 'node:process'];

const checkIsImportMeta = (node) =>
  node?.type === 'MetaProperty' && node.meta.name === 'import' && node.property.name === 'meta';

const getImportedName = (specifier) =>
  specifier.type === 'ImportSpecifier'
    ? (specifier.imported.name ?? specifier.imported.value)
    : undefined;

const checkIsProcessImport = (statement) =>
  statement.type === 'ImportDeclaration' &&
  PROCESS_MODULE_LIST.includes(getStringValue(statement.source));

const checkNamesWholeModule = (specifier) =>
  specifier.type !== 'ImportSpecifier' || getImportedName(specifier) === DEFAULT_EXPORT;

export const listProcessNames = (program) =>
  program.body
    .filter(checkIsProcessImport)
    .flatMap((statement) => statement.specifiers)
    .filter(checkNamesWholeModule)
    .map((specifier) => specifier.local.name);

export const prepareEnvReadVisitor = (onRead) => {
  let processNameList = [];

  const checkIsImportedProcess = (node) =>
    node?.type === 'Identifier' && processNameList.includes(node.name);

  const checkIsEnvHolder = (node) =>
    node !== null &&
    (checkIsGlobalReference(node, 'process') ||
      checkIsImportMeta(node) ||
      checkIsImportedProcess(node));

  return {
    Program(node) {
      processNameList = listProcessNames(node);
    },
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
        checkIsProcessImport(node) &&
        node.specifiers.some((specifier) => getImportedName(specifier) === ENV_PROPERTY)
      ) {
        onRead(node);
      }
    },
  };
};
