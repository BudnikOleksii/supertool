export const RULE_ID = 'code-conventions/translations-namespace';

const TRANSLATIONS_FUNCTION_LIST = ['useTranslations', 'getTranslations'];
const NAMESPACE_PROPERTY = 'namespace';
const MESSAGE =
  'Do not write a message namespace as a string. Reference I18N_NAMESPACE (packages/shared/src/constants/i18n-namespace.ts), and compose a nested one with a template literal: `${I18N_NAMESPACE.navigation}.labels`.';

const checkIsStringLiteral = (node) =>
  (node?.type === 'Literal' && typeof node.value === 'string') ||
  (node?.type === 'TemplateLiteral' && node.expressions.length === 0);

const getNamespaceProperty = (objectNode) =>
  objectNode.properties.find(
    (property) =>
      property.type === 'Property' &&
      !property.computed &&
      ((property.key.type === 'Identifier' && property.key.name === NAMESPACE_PROPERTY) ||
        (property.key.type === 'Literal' && property.key.value === NAMESPACE_PROPERTY)),
  );

export const getLiteralNamespaceNode = (callNode) => {
  const { callee } = callNode;

  if (callee.type !== 'Identifier' || !TRANSLATIONS_FUNCTION_LIST.includes(callee.name)) {
    return undefined;
  }

  const [argument] = callNode.arguments;

  if (checkIsStringLiteral(argument)) {
    return argument;
  }

  if (argument?.type === 'ObjectExpression') {
    const namespaceValue = getNamespaceProperty(argument)?.value;

    return checkIsStringLiteral(namespaceValue) ? namespaceValue : undefined;
  }

  return undefined;
};

export const translationsNamespace = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids a string literal as the namespace of useTranslations / getTranslations.',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const literalNode = getLiteralNamespaceNode(node);

        if (literalNode !== undefined) {
          context.report({ message: MESSAGE, node: literalNode });
        }
      },
    };
  },
};
