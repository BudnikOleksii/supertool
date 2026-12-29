import { getContextLocation, UNIT } from '../support/frontend-location.mjs';
import {
  checkIsGlobalObject,
  getPatternKeyNameList,
  getPropertyName,
} from '../support/visitor.mjs';

export const RULE_ID = 'adapter-boundaries/web-storage';

export const STORAGE_NAME_LIST = ['localStorage', 'sessionStorage'];

const KEY_VALUE_STORE_ADAPTER = 'key-value-store';

const prepareMessage = (name) =>
  `${name} is used only in packages/adapters/${KEY_VALUE_STORE_ADAPTER}. Use the port KeyValueStore; when it does not exist yet, create it together with its adapter.`;

export const checkMayUseStorage = (location) =>
  location.unit === UNIT.ADAPTER && location.name === KEY_VALUE_STORE_ADAPTER;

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
    docs: {
      description: 'Forbids localStorage and sessionStorage outside the adapter key-value-store.',
    },
    schema: [],
  },
  create(context) {
    const location = getContextLocation(context);

    if (location === undefined || checkMayUseStorage(location)) {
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
