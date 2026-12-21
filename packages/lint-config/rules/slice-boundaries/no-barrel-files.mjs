import { posix } from 'node:path';

import { getRepoPath, parseLayerPath } from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/no-barrel-files';

const INDEX_FILE_PATTERN = /^index\.[cm]?[jt]sx?$/u;
const IMPORT_STATEMENT_TYPE = 'ImportDeclaration';
const EXPORT_ALL_TYPE = 'ExportAllDeclaration';
const EXPORT_NAMED_TYPE = 'ExportNamedDeclaration';
const EXPORT_DEFAULT_TYPE = 'ExportDefaultDeclaration';

const checkIsDirective = (statement) =>
  statement.type === 'ExpressionStatement' && typeof statement.directive === 'string';

const checkIsReexport = (statement) =>
  statement.type === EXPORT_ALL_TYPE ||
  (statement.type === EXPORT_NAMED_TYPE &&
    (statement.declaration === null || statement.declaration === undefined)) ||
  (statement.type === EXPORT_DEFAULT_TYPE && statement.declaration.type === 'Identifier');

export const checkIsReexportOnlyBody = (statementList) => {
  const codeStatementList = statementList.filter((statement) => !checkIsDirective(statement));

  return (
    codeStatementList.some(checkIsReexport) &&
    codeStatementList.every(
      (statement) => statement.type === IMPORT_STATEMENT_TYPE || checkIsReexport(statement),
    )
  );
};

export const checkIsIndexFile = (repoPath) => INDEX_FILE_PATTERN.test(posix.basename(repoPath));

export const checkIsInLayerPackage = (repoPath) => parseLayerPath(repoPath) !== undefined;

export const noBarrelFiles = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids index files in a layer package and files whose only statements are re-exports.',
    },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    if (!checkIsInLayerPackage(repoPath)) {
      return {};
    }

    return {
      Program(node) {
        if (checkIsIndexFile(repoPath)) {
          context.report({
            message:
              'An index file is a barrel. There are no index files in a layer package: import the defining file by its path.',
            node,
          });

          return;
        }

        if (checkIsReexportOnlyBody(node.body)) {
          context.report({
            message:
              'This file only re-exports. Barrel files are forbidden: import the defining file by its path.',
            node,
          });
        }
      },
    };
  },
};
