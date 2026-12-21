import { getPropertyName, unwrapChain, walkNode } from './ast-walk.mjs';
import { getImportedName } from './import-source.mjs';
import { getRepoPath, parseLayerPath } from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/hook-reactions';

const HOOK_NAME_PATTERN = /^use[A-Z0-9]/u;
const USE_ROUTER = 'useRouter';
const NAVIGATION_METHOD_LIST = ['push', 'replace', 'back', 'forward', 'refresh'];
const NAVIGATION_FUNCTION_LIST = ['redirect', 'permanentRedirect', 'notFound'];
const TOAST = 'toast';
const ALERT = 'alert';
const LOCATION = 'location';
const LOCATION_METHOD_LIST = ['assign', 'replace', 'reload'];
const GLOBAL_OBJECT_LIST = ['window', 'globalThis'];
const FUNCTION_TYPE_LIST = ['ArrowFunctionExpression', 'FunctionExpression'];

export const checkIsPrivateFile = (repoPath) => {
  const parsed = parseLayerPath(repoPath);

  return parsed?.segment !== undefined && parsed.inSegmentList.length > 1;
};

const checkIsUseRouterCall = (node) =>
  node?.type === 'CallExpression' &&
  node.callee.type === 'Identifier' &&
  node.callee.name === USE_ROUTER;

const collectFileBindings = (program) => {
  const routerNameSet = new Set();
  const routerMethodNameSet = new Set();
  const reactionNameSet = new Set();

  walkNode(program, (node) => {
    if (node.type === 'ImportDeclaration') {
      node.specifiers
        .filter((specifier) => specifier.type === 'ImportSpecifier')
        .filter((specifier) =>
          [...NAVIGATION_FUNCTION_LIST, TOAST].includes(getImportedName(specifier)),
        )
        .forEach((specifier) => reactionNameSet.add(specifier.local.name));
    }

    if (node.type !== 'VariableDeclarator' || !checkIsUseRouterCall(node.init)) {
      return;
    }

    if (node.id.type === 'Identifier') {
      routerNameSet.add(node.id.name);
    }

    if (node.id.type === 'ObjectPattern') {
      node.id.properties
        .filter((property) => property.type === 'Property' && property.value.type === 'Identifier')
        .forEach((property) => routerMethodNameSet.add(property.value.name));
    }
  });

  return { routerNameSet, routerMethodNameSet, reactionNameSet };
};

const checkIsLocationObject = (node) =>
  (node.type === 'Identifier' && node.name === LOCATION) ||
  (node.type === 'MemberExpression' && getPropertyName(node) === LOCATION);

const getMemberCallReaction = ({ callee, bindings }) => {
  const object = unwrapChain(callee.object);
  const propertyName = getPropertyName(callee);

  if (
    NAVIGATION_METHOD_LIST.includes(propertyName) &&
    ((object.type === 'Identifier' && bindings.routerNameSet.has(object.name)) ||
      checkIsUseRouterCall(object))
  ) {
    return `router.${propertyName}()`;
  }

  if (LOCATION_METHOD_LIST.includes(propertyName) && checkIsLocationObject(object)) {
    return `location.${propertyName}()`;
  }

  if (object.type === 'Identifier' && bindings.reactionNameSet.has(object.name)) {
    return `${object.name}.${propertyName}()`;
  }

  if (
    propertyName === ALERT &&
    object.type === 'Identifier' &&
    GLOBAL_OBJECT_LIST.includes(object.name)
  ) {
    return 'alert()';
  }

  return undefined;
};

export const getReaction = ({ node, bindings }) => {
  if (node.type === 'AssignmentExpression') {
    const target = node.left;

    return target.type === 'MemberExpression' &&
      (checkIsLocationObject(target) || checkIsLocationObject(unwrapChain(target.object)))
      ? 'an assignment to location'
      : undefined;
  }

  if (node.type !== 'CallExpression') {
    return undefined;
  }

  const callee = unwrapChain(node.callee);

  if (callee.type === 'Identifier') {
    const { name } = callee;

    if (
      bindings.routerMethodNameSet.has(name) ||
      bindings.reactionNameSet.has(name) ||
      name === ALERT
    ) {
      return `${name}()`;
    }

    return undefined;
  }

  return callee.type === 'MemberExpression'
    ? getMemberCallReaction({ callee, bindings })
    : undefined;
};

const getHookFunction = (node) => {
  if (node.type === 'FunctionDeclaration' && HOOK_NAME_PATTERN.test(node.id?.name ?? '')) {
    return { name: node.id.name, body: node.body };
  }

  if (
    node.type === 'VariableDeclarator' &&
    node.id.type === 'Identifier' &&
    HOOK_NAME_PATTERN.test(node.id.name) &&
    FUNCTION_TYPE_LIST.includes(node.init?.type)
  ) {
    return { name: node.id.name, body: node.init.body };
  }

  return undefined;
};

export const getHookReactionList = (program) => {
  const bindings = collectFileBindings(program);
  const reactionList = [];
  const reportedNodeSet = new Set();

  walkNode(program, (node) => {
    const hook = getHookFunction(node);

    if (hook === undefined) {
      return;
    }

    walkNode(hook.body, (inner) => {
      const reaction = getReaction({ node: inner, bindings });

      if (reaction !== undefined && !reportedNodeSet.has(inner)) {
        reportedNodeSet.add(inner);
        reactionList.push({ hookName: hook.name, reaction, node: inner });
      }
    });
  });

  return reactionList;
};

export const hookReactions = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids a hook in a private directory that navigates or shows a user-facing reaction itself.',
    },
    schema: [],
  },
  create(context) {
    if (!checkIsPrivateFile(getRepoPath(context))) {
      return {};
    }

    return {
      Program(program) {
        getHookReactionList(program).forEach(({ hookName, reaction, node }) => {
          context.report({
            message: `The hook ${hookName} in a private directory reacts itself (${reaction}). A hook that holds logic takes onSuccess / onError; the component decides what the user sees.`,
            node,
          });
        });
      },
    };
  },
};
