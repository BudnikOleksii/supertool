export const RULE_ID = 'code-conventions/component-fc-type';

const COMPONENT_FILE_EXTENSION = '.tsx';
const COMPONENT_NAME_PATTERN = /^[A-Z](?=[A-Za-z0-9]*[a-z])[A-Za-z0-9]*$/u;
const FUNCTION_TYPE_LIST = ['ArrowFunctionExpression', 'FunctionExpression'];
const REACT_NAMESPACE = 'React';
const COMPONENT_WRAPPER_LIST = ['memo', 'forwardRef'];

export const checkIsComponentName = (name) => COMPONENT_NAME_PATTERN.test(name);

const checkHasTypedFirstParameter = (functionNode) => {
  const [firstParameter] = functionNode.params;
  const parameter =
    firstParameter?.type === 'AssignmentPattern' ? firstParameter.left : firstParameter;

  return parameter?.typeAnnotation !== undefined && parameter?.typeAnnotation !== null;
};

const getCalleeName = (callee) => {
  if (callee?.type === 'Identifier') {
    return callee.name;
  }

  if (
    callee?.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    callee.object.name === REACT_NAMESPACE
  ) {
    return callee.property.name;
  }

  return undefined;
};

// `memo<Props>(…)` and `forwardRef<Element, Props>(…)` type the component in the call itself.
const checkIsUntypedWrapperCall = (node) =>
  node?.type === 'CallExpression' &&
  !node.typeArguments &&
  COMPONENT_WRAPPER_LIST.includes(getCalleeName(node.callee));

const getComponentNode = (node) =>
  checkIsUntypedWrapperCall(node) ? getComponentNode(node.arguments[0]) : node;

export const checkIsBareTypedComponent = (declarator) => {
  const { id } = declarator;
  const componentNode = getComponentNode(declarator.init);

  return (
    id.type === 'Identifier' &&
    checkIsComponentName(id.name) &&
    !id.typeAnnotation &&
    componentNode !== null &&
    componentNode !== undefined &&
    FUNCTION_TYPE_LIST.includes(componentNode.type) &&
    !componentNode.typeParameters &&
    checkHasTypedFirstParameter(componentNode)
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
            message: `Type the component as FC<Props>: \`const ${node.id.name}: FC<${node.id.name}Props> = ({ … }) => …\`, not by annotating its props parameter. With memo the constant is typed the same way; forwardRef takes the types as forwardRef<Element, ${node.id.name}Props>(…).`,
            node: node.id,
          });
        }
      },
    };
  },
};
