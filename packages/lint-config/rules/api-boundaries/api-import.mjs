import { posix, relative, sep } from 'node:path';

export const API_ROOT = 'apps/api/';
export const API_SOURCE_ROOT = `${API_ROOT}src/`;
export const API_DATABASE_ROOT = `${API_SOURCE_ROOT}database/`;
export const API_MODULES_ROOT = `${API_SOURCE_ROOT}modules/`;

const API_TEST_ROOT = `${API_ROOT}test/`;
const SPEC_FILE_PATTERN = /\.spec\.[cm]?[jt]sx?$/u;
const SOURCE_EXTENSION_PATTERN = /\.(?:[cm]?[jt]sx?)$/u;
const RELATIVE_SPECIFIER_PATTERN = /^\.{1,2}(?:\/|$)/u;
const REQUIRE_NAME = 'require';

export const getRelativeFile = (context) =>
  relative(context.cwd, context.filename).split(sep).join('/');

export const checkIsApiFile = (file) => file.startsWith(API_ROOT);

export const checkIsApiTestFile = (file) =>
  file.startsWith(API_TEST_ROOT) || SPEC_FILE_PATTERN.test(file);

export const checkIsRelativeSpecifier = (specifier) => RELATIVE_SPECIFIER_PATTERN.test(specifier);

export const resolveImportTarget = ({ file, specifier }) => {
  if (!checkIsRelativeSpecifier(specifier)) {
    return undefined;
  }

  return posix.join(posix.dirname(file), specifier).replace(SOURCE_EXTENSION_PATTERN, '');
};

export const getFileStem = (path) => posix.basename(path).replace(SOURCE_EXTENSION_PATTERN, '');

const getStringValue = (node) =>
  node?.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined;

export const prepareImportVisitor = (onImport) => {
  const visitSource = ({ node, sourceNode }) => {
    const specifier = getStringValue(sourceNode);

    if (specifier !== undefined) {
      onImport({ node, specifier });
    }
  };

  return {
    ImportDeclaration(node) {
      visitSource({ node, sourceNode: node.source });
    },
    ExportNamedDeclaration(node) {
      visitSource({ node, sourceNode: node.source });
    },
    ExportAllDeclaration(node) {
      visitSource({ node, sourceNode: node.source });
    },
    ImportExpression(node) {
      visitSource({ node, sourceNode: node.source });
    },
    CallExpression(node) {
      if (node.callee.type === 'Identifier' && node.callee.name === REQUIRE_NAME) {
        visitSource({ node, sourceNode: node.arguments.at(0) });
      }
    },
  };
};
