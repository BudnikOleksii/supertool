const SKIPPED_KEY_LIST = ['parent', 'loc', 'range', 'start', 'end'];

const checkIsNode = (value) =>
  value !== null && typeof value === 'object' && typeof value.type === 'string';

export const walkNode = (node, visit) => {
  visit(node);

  Object.entries(node).forEach(([key, value]) => {
    if (SKIPPED_KEY_LIST.includes(key)) {
      return;
    }

    if (Array.isArray(value)) {
      value.filter(checkIsNode).forEach((child) => walkNode(child, visit));

      return;
    }

    if (checkIsNode(value)) {
      walkNode(value, visit);
    }
  });
};

export const getPropertyName = (memberExpression) => {
  const { property, computed } = memberExpression;

  if (!computed && property.type === 'Identifier') {
    return property.name;
  }

  if (property.type === 'Literal' && typeof property.value === 'string') {
    return property.value;
  }

  return undefined;
};

export const unwrapChain = (node) => (node?.type === 'ChainExpression' ? node.expression : node);
