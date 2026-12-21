import { prepareImportVisitor } from './import-source.mjs';
import { getRepoPath, parseLayerPath, resolveSpecifier } from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/no-cross-slice-import';

export const getCrossSliceProblem = ({ repoPath, specifier }) => {
  const from = parseLayerPath(repoPath);

  if (from?.slice === undefined) {
    return undefined;
  }

  const target = resolveSpecifier({ specifier, repoPath });

  if (target?.layer !== from.layer || target.slice === undefined || target.slice === from.slice) {
    return undefined;
  }

  return `The ${from.layer} slice "${from.slice}" imports the slice "${target.slice}" of the same layer ("${specifier}"). Slices of one layer never import each other: move what they share one layer down, or compose them one layer up through props and slots.`;
};

export const noCrossSliceImport = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids an import between two slices of the same layer.' },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    if (parseLayerPath(repoPath)?.slice === undefined) {
      return {};
    }

    return prepareImportVisitor(({ specifier, node }) => {
      const message = getCrossSliceProblem({ repoPath, specifier });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
