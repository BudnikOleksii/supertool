import { prepareImportVisitor } from './import-visitor.mjs';
import { checkIsTestFile, getImportVerdict, IMPORT_VERDICT, PACKAGE_TYPE } from './package-map.mjs';

export const RULE_ID = 'package-boundaries/layer-direction';

const SKIPPED_IMPORTER_TYPE_LIST = [PACKAGE_TYPE.API_APP, PACKAGE_TYPE.ADAPTER];

export const getLayerDirectionProblem = ({ importer, target }) => {
  if (
    importer?.type === undefined ||
    SKIPPED_IMPORTER_TYPE_LIST.includes(importer.type) ||
    target.type === PACKAGE_TYPE.ADAPTER
  ) {
    return undefined;
  }

  if (target.type === undefined) {
    return `${importer.name} (${importer.type}) imports ${target.name}, which has no type in the package map. The map of target-architecture §2 lists no edge to it.`;
  }

  const verdict = getImportVerdict({
    importerType: importer.type,
    targetType: target.type,
    isTestFile: checkIsTestFile(importer.subpath),
  });

  if (verdict === IMPORT_VERDICT.TEST_ONLY) {
    return `${importer.name} (${importer.type}) may import ${target.name} (${target.type}) only from a test file.`;
  }

  if (verdict === IMPORT_VERDICT.FORBIDDEN) {
    return `${importer.name} (${importer.type}) must not import ${target.name} (${target.type}): target-architecture §2 has no such edge.`;
  }

  return undefined;
};

export const layerDirection = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids an import between packages that the map of target-architecture §2 does not list.',
    },
    schema: [],
  },
  create(context) {
    return prepareImportVisitor(context, ({ importer, target, node }) => {
      const message = getLayerDirectionProblem({ importer, target });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
