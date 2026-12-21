export const GLOBAL_OBJECT_NAME_LIST = ['globalThis', 'window', 'self', 'global'];

export const getStringValue = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }

  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) {
    return node.quasis.at(0).value.cooked;
  }

  return undefined;
};

export const getPropertyName = (node) => {
  if (node.computed) {
    return getStringValue(node.property);
  }

  return node.property.type === 'Identifier' ? node.property.name : undefined;
};

export const checkIsGlobalObject = (node) =>
  node.type === 'Identifier' && GLOBAL_OBJECT_NAME_LIST.includes(node.name);

export const checkIsGlobalReference = (node, name) => {
  if (node.type === 'Identifier') {
    return node.name === name;
  }

  return (
    node.type === 'MemberExpression' &&
    checkIsGlobalObject(node.object) &&
    getPropertyName(node) === name
  );
};

export const getPatternKeyNameList = (pattern) =>
  pattern?.type === 'ObjectPattern'
    ? pattern.properties
        .filter((property) => property.type === 'Property')
        .map((property) =>
          property.computed
            ? getStringValue(property.key)
            : (property.key.name ?? property.key.value),
        )
    : [];

const getRequireSource = (node) =>
  node.callee.type === 'Identifier' && node.callee.name === 'require'
    ? node.arguments.at(0)
    : undefined;

export const prepareModuleSourceVisitor = (onSource) => {
  const visit = (sourceNode, node) => {
    const source = getStringValue(sourceNode);

    if (source !== undefined) {
      onSource({ source, node });
    }
  };

  return {
    ImportDeclaration: (node) => visit(node.source, node),
    ExportNamedDeclaration: (node) => visit(node.source, node),
    ExportAllDeclaration: (node) => visit(node.source, node),
    ImportExpression: (node) => visit(node.source, node),
    TSExternalModuleReference: (node) => visit(node.expression, node),
    CallExpression: (node) => visit(getRequireSource(node), node),
  };
};

export const combineVisitors = (...visitorList) => {
  const combined = {};

  visitorList.forEach((visitor) => {
    Object.entries(visitor).forEach(([type, handler]) => {
      const previous = combined[type];

      combined[type] =
        previous === undefined
          ? handler
          : (node) => {
              previous(node);
              handler(node);
            };
    });
  });

  return combined;
};

export const checkIsModuleOf = (source, packageName) =>
  source === packageName || source.startsWith(`${packageName}/`);
