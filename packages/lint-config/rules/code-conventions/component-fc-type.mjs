export const RULE_ID = 'code-conventions/component-fc-type';

const COMPONENT_FILE_EXTENSION = '.tsx';
const COMPONENT_NAME_PATTERN = /^[A-Z](?=[A-Za-z0-9]*[a-z])[A-Za-z0-9]*$/u;
const FUNCTION_TYPE_LIST = ['ArrowFunctionExpression', 'FunctionExpression'];

export const checkIsComponentName = (name) => COMPONENT_NAME_PATTERN.test(name);

const checkHasTypedFirstParameter = (functionNode) => {
  const [firstParameter] = functionNode.params;
  const parameter =
    firstParameter?.type === 'AssignmentPattern' ? firstParameter.left : firstParameter;

  return parameter?.typeAnnotation !== undefined && parameter?.typeAnnotation !== null;
};

export const checkIsBareTypedComponent = (declarator) => {
  const { id, init } = declarator;

  return (
    id.type === 'Identifier' &&
    checkIsComponentName(id.name) &&
    !id.typeAnnotation &&
    init !== null &&
    init !== undefined &&
    FUNCTION_TYPE_LIST.includes(init.type) &&
    !init.typeParameters &&
    checkHasTypedFirstParameter(init)
  );
};

export const componentFcType = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids a component that types its props parameter instead of being typed as FC<Props>.',
    },
    schema: [],
  },
  create(context) {
    if (!context.filename.endsWith(COMPONENT_FILE_EXTENSION)) {
      return {};
    }

    return {
      VariableDeclarator(node) {
        if (checkIsBareTypedComponent(node)) {
          context.report({
            message: `Type the component as FC<Props>: \`const ${node.id.name}: FC<${node.id.name}Props> = ({ … }) => …\`, not by annotating its props parameter.`,
            node: node.id,
          });
        }
      },
    };
  },
};
