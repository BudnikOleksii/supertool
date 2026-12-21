import { prepareImportVisitor } from './import-source.mjs';
import {
  getRepoPath,
  parseLayerPath,
  resolveSpecifier,
  SEGMENT_ORDER_LIST,
} from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/segment-direction';

const DIRECTION = SEGMENT_ORDER_LIST.join(' → ');

export const getSegmentDirectionProblem = ({ repoPath, specifier }) => {
  const from = parseLayerPath(repoPath);
  const fromIndex = SEGMENT_ORDER_LIST.indexOf(from?.segment);

  if (fromIndex === -1) {
    return undefined;
  }

  const target = resolveSpecifier({ specifier, repoPath });

  if (target?.layer !== from.layer || target.slice !== from.slice) {
    return undefined;
  }

  const targetIndex = SEGMENT_ORDER_LIST.indexOf(target.segment);

  if (targetIndex === -1 || targetIndex >= fromIndex) {
    return undefined;
  }

  return `The ${from.segment} segment imports the ${target.segment} segment ("${specifier}"). Inside a slice imports go only ${DIRECTION} (T-47).`;
};

export const segmentDirection = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids an import against ui → api → model → lib inside a slice.' },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    if (parseLayerPath(repoPath)?.segment === undefined) {
      return {};
    }

    return prepareImportVisitor(({ specifier, node }) => {
      const message = getSegmentDirectionProblem({ repoPath, specifier });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
