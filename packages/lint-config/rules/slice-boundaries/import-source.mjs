const TYPE_KIND = 'type';
const REQUIRE_NAME = 'require';

const checkIsStringLiteral = (node) => node?.type === 'Literal' && typeof node.value === 'string';

const checkIsTypeOnlyImport = (node) =>
  node.importKind === TYPE_KIND ||
  (node.specifiers.length > 0 &&
    node.specifiers.every((specifier) => specifier.importKind === TYPE_KIND));

const checkIsTypeOnlyExport = (node) =>
  node.exportKind === TYPE_KIND ||
  (node.specifiers?.length > 0 &&
    node.specifiers.every((specifier) => specifier.exportKind === TYPE_KIND));

export const getImportedName = (specifier) => specifier.imported?.name ?? specifier.imported?.value;

export const prepareImportVisitor = (onImport) => ({
  ImportDeclaration(node) {
    onImport({
      specifier: node.source.value,
      node: node.source,
      declaration: node,
      typeOnly: checkIsTypeOnlyImport(node),
    });
  },
  ExportNamedDeclaration(node) {
    if (node.source === null || node.source === undefined) {
      return;
    }

    onImport({
      specifier: node.source.value,
      node: node.source,
      declaration: node,
      typeOnly: checkIsTypeOnlyExport(node),
    });
  },
  ExportAllDeclaration(node) {
    onImport({
      specifier: node.source.value,
      node: node.source,
      declaration: node,
      typeOnly: node.exportKind === TYPE_KIND,
    });
  },
  ImportExpression(node) {
    if (checkIsStringLiteral(node.source)) {
      onImport({
        specifier: node.source.value,
        node: node.source,
        declaration: node,
        typeOnly: false,
      });
    }
  },
  CallExpression(node) {
    const [argument] = node.arguments;

    if (
      node.callee.type === 'Identifier' &&
      node.callee.name === REQUIRE_NAME &&
      node.arguments.length === 1 &&
      checkIsStringLiteral(argument)
    ) {
      onImport({ specifier: argument.value, node: argument, declaration: node, typeOnly: false });
    }
  },
});
