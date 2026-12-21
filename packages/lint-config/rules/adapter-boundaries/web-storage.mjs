import { getContextLocation } from '../support/frontend-location.mjs';
import {
  checkIsGlobalObject,
  getPatternKeyNameList,
  getPropertyName,
} from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/web-storage';

export const STORAGE_NAME_LIST = ['localStorage', 'sessionStorage'];

const prepareMessage = (name) =>
  `${name} is not used anywhere: there is no storage port. Keep the state on the server, or add a port in §5 first.`;

export const checkIsStorageReference = (node) => {
  const { parent } = node;

  if (parent?.type === 'MemberExpression' && parent.property === node && !parent.computed) {
    return false;
  }

  if (
    parent?.type === 'Property' &&
    (parent.parent?.type === 'ObjectPattern' || (parent.key === node && !parent.shorthand))
  ) {
    return false;
  }

  return !['TSPropertySignature', 'PropertyDefinition', 'MethodDefinition'].includes(parent?.type);
};

export const webStorage = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids localStorage and sessionStorage in every form.' },
    schema: [],
  },
  create(context) {
    if (getContextLocation(context) === undefined) {
      return {};
    }

    const report = (name, node) => context.report({ message: prepareMessage(name), node });

    return {
      Identifier(node) {
        if (STORAGE_NAME_LIST.includes(node.name) && checkIsStorageReference(node)) {
          report(node.name, node);
        }
      },
      MemberExpression(node) {
        const name = getPropertyName(node);

        if (STORAGE_NAME_LIST.includes(name) && checkIsGlobalObject(node.object)) {
          report(name, node);
        }
      },
      VariableDeclarator(node) {
        if (node.init === null || !checkIsGlobalObject(node.init)) {
          return;
        }

        getPatternKeyNameList(node.id)
          .filter((name) => STORAGE_NAME_LIST.includes(name))
          .forEach((name) => report(name, node));
      },
    };
  },
};
