import { prepareImportVisitor } from './import-visitor.mjs';
import { PACKAGE_TYPE } from './package-map.mjs';

export const RULE_ID = 'package-boundaries/adapter-isolation';

const ADAPTER_TARGET_TYPE_LIST = [PACKAGE_TYPE.CORE, PACKAGE_TYPE.TOOLING];
const COMPOSITION_DIRECTORY = 'src/composition/';

const getImporterLabel = (importer) => importer?.name ?? 'a file outside every package';

export const getAdapterIsolationProblem = ({ importer, target }) => {
  if (importer?.type === PACKAGE_TYPE.ADAPTER && !ADAPTER_TARGET_TYPE_LIST.includes(target.type)) {
    return `The adapter ${importer.name} imports ${target.name}; an adapter imports nothing internal except @supertool/core and the tooling packages (T-71).`;
  }

  if (target.type !== PACKAGE_TYPE.ADAPTER) {
    return undefined;
  }

  if (importer?.type !== PACKAGE_TYPE.APP_SHELL) {
    return `${getImporterLabel(importer)} imports the adapter ${target.name}; only @supertool/app-shell imports adapters, inside src/composition/.`;
  }

  if (!importer.subpath.startsWith(COMPOSITION_DIRECTORY)) {
    return `@supertool/app-shell imports the adapter ${target.name} outside ${COMPOSITION_DIRECTORY}; adapters are wired only in a composition root.`;
  }

  return undefined;
};

export const adapterIsolation = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids an adapter importing anything internal except @supertool/core, and any import of an adapter outside app-shell/src/composition.',
    },
    schema: [],
  },
  create(context) {
    return prepareImportVisitor(context, ({ importer, target, node }) => {
      const message = getAdapterIsolationProblem({ importer, target });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
