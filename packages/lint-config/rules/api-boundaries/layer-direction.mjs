import {
  API_DATABASE_ROOT,
  API_SOURCE_ROOT,
  checkIsApiFile,
  checkIsApiTestFile,
  getFileStem,
  getRelativeFile,
  prepareImportVisitor,
  resolveImportTarget,
} from './api-import.mjs';

export const RULE_ID = 'api-boundaries/layer-direction';

const DRIZZLE_PACKAGE = 'drizzle-orm';
const DATABASE_ENUMS_TARGET = `${API_DATABASE_ROOT}schemas/enums`;
const LAYERED_ROOT_LIST = [`${API_SOURCE_ROOT}modules/`, `${API_SOURCE_ROOT}shared/`];

const LAYER = {
  CONTROLLER: 'controller',
  SERVICE: 'service',
  REPOSITORY: 'repository',
};

const getLayer = (path) => getFileStem(path).split('.').at(-1);

const checkIsDrizzleSpecifier = (specifier) =>
  specifier === DRIZZLE_PACKAGE || specifier.startsWith(`${DRIZZLE_PACKAGE}/`);

const checkIsDatabaseFile = (file) => file.startsWith(API_DATABASE_ROOT);

const checkIsLayeredFile = (file) => LAYERED_ROOT_LIST.some((root) => file.startsWith(root));

const checkMayTouchDatabase = (file) =>
  getLayer(file) === LAYER.REPOSITORY || checkIsDatabaseFile(file);

const checkIsDatabaseTarget = (target) =>
  target !== undefined && checkIsDatabaseFile(target) && target !== DATABASE_ENUMS_TARGET;

const getDrizzleProblem = ({ file, specifier }) =>
  checkIsDrizzleSpecifier(specifier) && !checkMayTouchDatabase(file)
    ? `"${specifier}" is imported outside a repository. Only *.repository.ts and src/database/ touch Drizzle (controllers → services → repositories).`
    : undefined;

const getDatabaseProblem = ({ file, specifier, target }) =>
  checkIsLayeredFile(file) && !checkMayTouchDatabase(file) && checkIsDatabaseTarget(target)
    ? `"${specifier}" reaches into src/database/ from a ${getLayer(file)} file. Only repositories import src/database/: move the database access into a repository, or a pure helper out of src/database/ (src/database/schemas/enums is the one exception, for enum values).`
    : undefined;

const getLayerProblem = ({ file, specifier, target }) => {
  if (target === undefined) {
    return undefined;
  }

  const fileLayer = getLayer(file);
  const targetLayer = getLayer(target);

  if (fileLayer === LAYER.CONTROLLER && targetLayer === LAYER.REPOSITORY) {
    return `A controller imports the repository "${specifier}". Controllers call services; only services call repositories.`;
  }

  if (fileLayer === LAYER.SERVICE && targetLayer === LAYER.CONTROLLER) {
    return `A service imports the controller "${specifier}". The direction is controller → service → repository.`;
  }

  return undefined;
};

export const getLayerDirectionProblem = ({ file, specifier }) => {
  if (!checkIsApiFile(file) || checkIsApiTestFile(file)) {
    return undefined;
  }

  const target = resolveImportTarget({ file, specifier });

  return (
    getDrizzleProblem({ file, specifier }) ??
    getDatabaseProblem({ file, specifier, target }) ??
    getLayerProblem({ file, specifier, target })
  );
};

export const layerDirection = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Keeps the API layering: controllers → services → repositories, and only repositories touch Drizzle and src/database/.',
    },
    schema: [],
  },
  create(context) {
    const file = getRelativeFile(context);

    return prepareImportVisitor(({ node, specifier }) => {
      const message = getLayerDirectionProblem({ file, specifier });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
