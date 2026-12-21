import { prepareImportVisitor } from '../slice-boundaries/import-source.mjs';
import {
  checkIsPackageOrSubpath,
  getRepoPath,
  LAYER,
  parseLayerPath,
  SEGMENT,
} from '../slice-boundaries/layer-path.mjs';

export const RULE_ID = 'state-boundaries/segment-store';

const ZUSTAND = 'zustand';

export const checkIsStoreLocation = (repoPath) => {
  const parsed = parseLayerPath(repoPath);

  return parsed?.layer === LAYER.FEATURES && parsed.segment === SEGMENT.MODEL;
};

export const segmentStore = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids a zustand import outside features/<slice>/model.' },
    schema: [],
  },
  create(context) {
    if (checkIsStoreLocation(getRepoPath(context))) {
      return {};
    }

    return prepareImportVisitor(({ specifier, node }) => {
      if (checkIsPackageOrSubpath(specifier, ZUSTAND)) {
        context.report({
          message: `A zustand store lives only in the model segment of a feature slice (packages/features/src/<slice>/model/), never here (T-15).`,
          node,
        });
      }
    });
  },
};
