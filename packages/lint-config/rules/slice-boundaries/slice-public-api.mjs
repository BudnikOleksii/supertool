import { prepareImportVisitor } from './import-source.mjs';
import {
  checkIsSlicedLayer,
  getLayerPackageOfSpecifier,
  getRepoPath,
  parseLayerPath,
} from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/slice-public-api';

const PUBLIC_PATH_PATTERN = /^\/src\/[^/]+\/[^/]+\/[^/]+$/u;

export const getPublicApiProblem = ({ repoPath, specifier }) => {
  const layerPackage = getLayerPackageOfSpecifier(specifier);

  if (layerPackage === undefined || !checkIsSlicedLayer(layerPackage.layer)) {
    return undefined;
  }

  if (parseLayerPath(repoPath)?.packageDirectory === layerPackage.directory) {
    return undefined;
  }

  if (PUBLIC_PATH_PATTERN.test(specifier.slice(layerPackage.name.length))) {
    return undefined;
  }

  return `"${specifier}" is not the public API of a slice. Import exactly ${layerPackage.name}/src/<slice>/<segment>/<file>: no slice or segment root, no private directory.`;
};

export const slicePublicApi = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids an import of another package slice that is not exactly src/<slice>/<segment>/<file>.',
    },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    return prepareImportVisitor(({ specifier, node }) => {
      const message = getPublicApiProblem({ repoPath, specifier });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
