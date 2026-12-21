import { getPropertyName } from '../slice-boundaries/ast-walk.mjs';
import { getImportedName } from '../slice-boundaries/import-source.mjs';
import { getRepoPath } from '../slice-boundaries/layer-path.mjs';

export const RULE_ID = 'strict-context/no-direct-create-context';

export const STRICT_CONTEXT_DIRECTORY = 'packages/shared/lib/src/strict-context/';

const REACT = 'react';
const CREATE_CONTEXT = 'createContext';
const MESSAGE =
  'Create a context with createStrictContext from @supertool/lib/src/strict-context, never with createContext directly (T-53).';

export const checkIsFactoryFile = (repoPath) => repoPath.startsWith(STRICT_CONTEXT_DIRECTORY);

const checkIsWholeModuleSpecifier = (specifier) =>
  specifier.type === 'ImportDefaultSpecifier' || specifier.type === 'ImportNamespaceSpecifier';

export const noDirectCreateContext = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Forbids createContext outside the createStrictContext factory (T-53).',
    },
    schema: [],
  },
  create(context) {
    if (checkIsFactoryFile(getRepoPath(context))) {
      return {};
    }

    const reactNameSet = new Set();

    return {
      ImportDeclaration(node) {
        if (node.source.value !== REACT) {
          return;
        }

        node.specifiers.forEach((specifier) => {
          if (checkIsWholeModuleSpecifier(specifier)) {
            reactNameSet.add(specifier.local.name);

            return;
          }

          if (getImportedName(specifier) === CREATE_CONTEXT) {
            context.report({ message: MESSAGE, node: specifier });
          }
        });
      },
      ExportNamedDeclaration(node) {
        if (node.source?.value !== REACT) {
          return;
        }

        node.specifiers
          .filter((specifier) => (specifier.local.name ?? specifier.local.value) === CREATE_CONTEXT)
          .forEach((specifier) => context.report({ message: MESSAGE, node: specifier }));
      },
      MemberExpression(node) {
        if (
          node.object.type === 'Identifier' &&
          reactNameSet.has(node.object.name) &&
          getPropertyName(node) === CREATE_CONTEXT
        ) {
          context.report({ message: MESSAGE, node });
        }
      },
    };
  },
};
