export const RULE_ID = 'api-boundaries/explicit-inject';

const PROVIDER_DECORATOR_LIST = ['Injectable', 'Controller'];
const INJECT_DECORATOR = 'Inject';
const TYPE_KIND = 'type';
const CONSTRUCTOR_KIND = 'constructor';

const getDecoratorName = (decorator) => {
  const { expression } = decorator;
  const callee = expression.type === 'CallExpression' ? expression.callee : expression;

  return callee.type === 'Identifier' ? callee.name : undefined;
};

const findDecorator = (node, name) =>
  (node.decorators ?? []).find((decorator) => getDecoratorName(decorator) === name);

export const checkIsProviderClass = (classNode) =>
  PROVIDER_DECORATOR_LIST.some((name) => findDecorator(classNode, name) !== undefined);

const getParameterTarget = (parameter) =>
  parameter.type === 'TSParameterProperty' ? parameter.parameter : parameter;

const getParameterName = (parameter) => {
  const target = getParameterTarget(parameter);
  const identifier = target.type === 'AssignmentPattern' ? target.left : target;

  return identifier.type === 'Identifier' ? identifier.name : 'parameter';
};

const getTypeReferenceName = (parameter) => {
  const target = getParameterTarget(parameter);
  const identifier = target.type === 'AssignmentPattern' ? target.left : target;
  const typeNode = identifier.typeAnnotation?.typeAnnotation;

  return typeNode?.type === 'TSTypeReference' && typeNode.typeName.type === 'Identifier'
    ? typeNode.typeName.name
    : undefined;
};

const getInjectTokenName = (injectDecorator) => {
  const { expression } = injectDecorator;
  const token = expression.type === 'CallExpression' ? expression.arguments.at(0) : undefined;

  return token?.type === 'Identifier' ? token.name : undefined;
};

export const getParameterProblemList = ({ parameter, className, typeOnlyNameList }) => {
  const name = getParameterName(parameter);
  const injectDecorator = findDecorator(parameter, INJECT_DECORATOR);
  const typeName = getTypeReferenceName(parameter);
  const missingInjectProblemList =
    injectDecorator === undefined
      ? [
          `The constructor parameter "${name}" of ${className} has no @Inject(X). Nest DI here never relies on emitDecoratorMetadata: SWC (Vitest) emits Object for it and DI fails.`,
        ]
      : [];
  const resolvedByType =
    injectDecorator === undefined || getInjectTokenName(injectDecorator) === typeName;
  const typeImportProblemList =
    typeName !== undefined && typeOnlyNameList.includes(typeName) && resolvedByType
      ? [
          `"${typeName}" is injected into ${className} but imported with "import type". SWC erases type-only imports, so DI cannot resolve it; import it as a value and pass it to @Inject(${typeName}).`,
        ]
      : [];

  return [...missingInjectProblemList, ...typeImportProblemList];
};

const getTypeOnlyNameList = (programNode) =>
  programNode.body
    .filter((statement) => statement.type === 'ImportDeclaration')
    .flatMap((declaration) =>
      declaration.specifiers
        .filter(
          (specifier) => declaration.importKind === TYPE_KIND || specifier.importKind === TYPE_KIND,
        )
        .map((specifier) => specifier.local.name),
    );

const findConstructor = (classNode) =>
  classNode.body.body.find(
    (member) => member.type === 'MethodDefinition' && member.kind === CONSTRUCTOR_KIND,
  );

export const explicitInject = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Requires @Inject(X) on every constructor parameter of an @Injectable or @Controller class, and forbids injecting a type-only import.',
    },
    schema: [],
  },
  create(context) {
    const checkClass = (classNode) => {
      const constructorNode = findConstructor(classNode);

      if (constructorNode === undefined || !checkIsProviderClass(classNode)) {
        return;
      }

      const className = classNode.id?.name ?? 'an anonymous class';
      const typeOnlyNameList = getTypeOnlyNameList(context.sourceCode.ast);

      constructorNode.value.params.forEach((parameter) => {
        getParameterProblemList({ parameter, className, typeOnlyNameList }).forEach((message) => {
          context.report({ message, node: parameter });
        });
      });
    };

    return {
      ClassDeclaration: checkClass,
      ClassExpression: checkClass,
    };
  },
};
