import { getPropertyName, unwrapChain, walkNode } from '../slice-boundaries/ast-walk.mjs';
import { getImportedName } from '../slice-boundaries/import-source.mjs';
import {
  checkIsPackageOrSubpath,
  getRepoPath,
  LAYER,
  parseLayerPath,
  resolveSpecifier,
  SEGMENT,
} from '../slice-boundaries/layer-path.mjs';

export const RULE_ID = 'surfaces-boundaries/no-state-no-transport';

const STORE_PACKAGE_LIST = ['zustand', 'effector'];
const STORE_PREFIX_LIST = ['effector-', '@effector/'];
const REACT = 'react';
const CONTEXT_FACTORY_NAME_LIST = ['createContext', 'createStrictContext'];
const USE_SERVER = 'use server';
const PORTS_PATH = '@supertool/core/src/ports';
const FUNCTION_TYPE_LIST = ['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'];
const TYPE_DECLARATION_TYPE_LIST = ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration'];

const PROBLEM = {
  STORE: 'A surface holds no store: state that outlives a component lives in a feature model.',
  CONTEXT:
    'A surface defines no context: a context read by one slice is declared in that slice (T-53).',
  USE_SERVER:
    "A surface has no 'use server' directive: server actions are bound in app-shell (T-40).",
  API_READER:
    'A surface never imports a value from an api segment: the reader or action runs inside the feature or the composition root.',
  PORT_CALL:
    'A surface never calls a port method: it may only forward a port it receives as a prop.',
};

export const checkIsSurfaceFile = (repoPath) => parseLayerPath(repoPath)?.layer === LAYER.SURFACES;

const checkIsStoreSpecifier = (specifier) =>
  STORE_PACKAGE_LIST.some((packageName) => checkIsPackageOrSubpath(specifier, packageName)) ||
  STORE_PREFIX_LIST.some((prefix) => specifier.startsWith(prefix));

const checkIsTypeOnlyImport = (node) =>
  node.importKind === 'type' ||
  (node.specifiers.length > 0 && node.specifiers.every(({ importKind }) => importKind === 'type'));

const getImportProblemList = ({ node, repoPath }) => {
  const specifier = node.source.value;
  const problemList = [];

  if (checkIsStoreSpecifier(specifier)) {
    problemList.push({ message: PROBLEM.STORE, node: node.source });
  }

  node.specifiers
    .filter((specifier) => specifier.type === 'ImportSpecifier')
    .filter((specifier) => CONTEXT_FACTORY_NAME_LIST.includes(getImportedName(specifier)))
    .forEach((specifier) => problemList.push({ message: PROBLEM.CONTEXT, node: specifier }));

  const target = resolveSpecifier({ specifier, repoPath });

  if (target?.segment === SEGMENT.API && !checkIsTypeOnlyImport(node)) {
    problemList.push({ message: PROBLEM.API_READER, node: node.source });
  }

  return problemList;
};

const checkIsUseServerDirective = (statement) =>
  statement.type === 'ExpressionStatement' && statement.directive === USE_SERVER;

const getDirectiveStatementList = (node) => {
  if (node.type === 'Program') {
    return node.body;
  }

  if (FUNCTION_TYPE_LIST.includes(node.type) && node.body?.type === 'BlockStatement') {
    return node.body.body;
  }

  return [];
};

const getTypeReferenceName = (typeNode) => {
  if (typeNode?.type !== 'TSTypeReference') {
    return undefined;
  }

  const { typeName } = typeNode;

  if (typeName.type === 'Identifier') {
    return typeName.name;
  }

  return typeName.type === 'TSQualifiedName' && typeName.left.type === 'Identifier'
    ? typeName.left.name
    : undefined;
};

const getMemberList = (typeNode) => {
  if (typeNode?.type === 'TSTypeLiteral') {
    return typeNode.members;
  }

  if (typeNode?.type === 'TSInterfaceBody') {
    return typeNode.body;
  }

  return [];
};

const getMemberName = (member) => member.key?.name ?? member.key?.value;

const collectPortTypes = (program) => {
  const portTypeNameSet = new Set();
  const containerByName = new Map();

  program.body
    .filter((statement) => statement.type === 'ImportDeclaration')
    .filter((statement) => checkIsPackageOrSubpath(statement.source.value, PORTS_PATH))
    .forEach((statement) =>
      statement.specifiers.forEach((specifier) => portTypeNameSet.add(specifier.local.name)),
    );

  const getPortKeySet = (typeNode) =>
    new Set(
      getMemberList(typeNode)
        .filter((member) =>
          portTypeNameSet.has(getTypeReferenceName(member.typeAnnotation?.typeAnnotation)),
        )
        .map(getMemberName),
    );

  walkNode(program, (node) => {
    if (!TYPE_DECLARATION_TYPE_LIST.includes(node.type)) {
      return;
    }

    const typeNode = node.type === 'TSInterfaceDeclaration' ? node.body : node.typeAnnotation;

    containerByName.set(node.id.name, getPortKeySet(typeNode));
  });

  const getContainerKeySet = (typeNode) => {
    if (typeNode?.type === 'TSTypeLiteral') {
      return getPortKeySet(typeNode);
    }

    const name = getTypeReferenceName(typeNode);

    if (containerByName.has(name)) {
      return containerByName.get(name);
    }

    const [firstArgument] =
      typeNode?.typeArguments?.params ?? typeNode?.typeParameters?.params ?? [];

    return firstArgument === undefined ? new Set() : getContainerKeySet(firstArgument);
  };

  return { portTypeNameSet, getContainerKeySet };
};

const getBindingName = (pattern) => {
  if (pattern.type === 'Identifier') {
    return pattern.name;
  }

  return pattern.type === 'AssignmentPattern' ? getBindingName(pattern.left) : undefined;
};

const collectPortBindings = (program) => {
  const { portTypeNameSet, getContainerKeySet } = collectPortTypes(program);
  const portNameSet = new Set();
  const containerKeyByName = new Map();

  const addPattern = (pattern, typeNode) => {
    if (pattern === undefined || typeNode === undefined) {
      return;
    }

    if (pattern.type === 'Identifier') {
      if (portTypeNameSet.has(getTypeReferenceName(typeNode))) {
        portNameSet.add(pattern.name);
      } else {
        containerKeyByName.set(pattern.name, getContainerKeySet(typeNode));
      }

      return;
    }

    if (pattern.type !== 'ObjectPattern') {
      return;
    }

    const keySet = getContainerKeySet(typeNode);

    pattern.properties
      .filter((property) => property.type === 'Property' && keySet.has(getMemberName(property)))
      .map((property) => getBindingName(property.value))
      .filter((name) => name !== undefined)
      .forEach((name) => portNameSet.add(name));
  };

  walkNode(program, (node) => {
    if (FUNCTION_TYPE_LIST.includes(node.type)) {
      node.params.forEach((param) => addPattern(param, param.typeAnnotation?.typeAnnotation));
    }

    if (node.type === 'VariableDeclarator') {
      const declaredType = node.id.typeAnnotation?.typeAnnotation;

      addPattern(node.id, declaredType);

      if (FUNCTION_TYPE_LIST.includes(node.init?.type) && declaredType !== undefined) {
        addPattern(node.init.params.at(0), declaredType);
      }
    }
  });

  return { portNameSet, containerKeyByName };
};

const checkIsPortCall = ({ node, bindings }) => {
  if (node.type !== 'CallExpression') {
    return false;
  }

  const callee = unwrapChain(node.callee);

  if (callee.type !== 'MemberExpression') {
    return false;
  }

  const object = unwrapChain(callee.object);

  if (object.type === 'Identifier') {
    return bindings.portNameSet.has(object.name);
  }

  if (object.type !== 'MemberExpression') {
    return false;
  }

  const root = unwrapChain(object.object);

  return (
    root.type === 'Identifier' &&
    bindings.containerKeyByName.get(root.name)?.has(getPropertyName(object)) === true
  );
};

export const getSurfaceProblemList = ({ program, repoPath }) => {
  const problemList = [];
  const bindings = collectPortBindings(program);
  const reactNameSet = new Set();

  program.body
    .filter((statement) => statement.type === 'ImportDeclaration')
    .forEach((statement) => {
      problemList.push(...getImportProblemList({ node: statement, repoPath }));

      if (statement.source.value === REACT) {
        statement.specifiers
          .filter(({ type }) => type !== 'ImportSpecifier')
          .forEach((specifier) => reactNameSet.add(specifier.local.name));
      }
    });

  walkNode(program, (node) => {
    getDirectiveStatementList(node)
      .filter(checkIsUseServerDirective)
      .forEach((statement) => problemList.push({ message: PROBLEM.USE_SERVER, node: statement }));

    if (
      node.type === 'MemberExpression' &&
      node.object.type === 'Identifier' &&
      reactNameSet.has(node.object.name) &&
      CONTEXT_FACTORY_NAME_LIST.includes(getPropertyName(node))
    ) {
      problemList.push({ message: PROBLEM.CONTEXT, node });
    }

    if (checkIsPortCall({ node, bindings })) {
      problemList.push({ message: PROBLEM.PORT_CALL, node });
    }
  });

  return problemList;
};

export const noStateNoTransport = {
  meta: {
    type: 'problem',
    docs: {
      description:
        "Forbids in surfaces: a store, a context definition, 'use server', a port method call and an api-segment value import.",
    },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    if (!checkIsSurfaceFile(repoPath)) {
      return {};
    }

    return {
      Program(program) {
        getSurfaceProblemList({ program, repoPath }).forEach(({ message, node }) => {
          context.report({ message, node });
        });
      },
    };
  },
};
