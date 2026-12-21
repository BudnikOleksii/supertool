import { findImporter, resolveImportTarget } from './workspace.mjs';

const REQUIRE_NAME = 'require';

const getStringLiteral = (node) =>
  node?.type === 'Literal' && typeof node.value === 'string' ? node.value : undefined;

const checkIsRequireCall = (node) =>
  node.callee.type === 'Identifier' &&
  node.callee.name === REQUIRE_NAME &&
  node.arguments.length === 1;

export const prepareImportVisitor = (context, onImport) => {
  const root = context.cwd;
  const filename = context.filename;
  const importer = findImporter({ filename, root });

  const visit = (sourceNode) => {
    const specifier = getStringLiteral(sourceNode);

    if (specifier === undefined) {
      return;
    }

    const target = resolveImportTarget({ specifier, filename, root });

    if (target === undefined || target.name === importer?.name) {
      return;
    }

    onImport({ importer, target, specifier, node: sourceNode });
  };

  return {
    ImportDeclaration(node) {
      visit(node.source);
    },
    ExportNamedDeclaration(node) {
      visit(node.source);
    },
    ExportAllDeclaration(node) {
      visit(node.source);
    },
    ImportExpression(node) {
      visit(node.source);
    },
    CallExpression(node) {
      if (checkIsRequireCall(node)) {
        visit(node.arguments.at(0));
      }
    },
  };
};
