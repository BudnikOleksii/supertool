const MARKER_NAME = 'contourFixtureViolation';

const marker = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === MARKER_NAME) {
          context.report({ message: `${MARKER_NAME}() marks a violation for the fixtures`, node });
        }
      },
    };
  },
};

const plugin = {
  meta: { name: 'contour-fixture' },
  rules: { marker },
};

export default plugin;
