import {
  API_MODULES_ROOT,
  getFileStem,
  getRelativeFile,
  prepareImportVisitor,
  resolveImportTarget,
} from './api-import.mjs';

export const RULE_ID = 'api-boundaries/module-isolation';

const PUBLIC_FILE_KIND_LIST = ['module', 'service'];

const getModuleName = (path) =>
  path.startsWith(API_MODULES_ROOT)
    ? path.slice(API_MODULES_ROOT.length).split('/').at(0)
    : undefined;

const checkIsModulePublicFile = ({ target, moduleName }) => {
  const pathInModule = target.slice(`${API_MODULES_ROOT}${moduleName}/`.length);

  return (
    !pathInModule.includes('/') &&
    PUBLIC_FILE_KIND_LIST.includes(getFileStem(pathInModule).split('.').at(-1))
  );
};

export const getModuleIsolationProblem = ({ file, specifier }) => {
  const fileModule = getModuleName(file);
  const target = resolveImportTarget({ file, specifier });

  if (fileModule === undefined || target === undefined) {
    return undefined;
  }

  const targetModule = getModuleName(target);

  if (
    targetModule === undefined ||
    targetModule === fileModule ||
    checkIsModulePublicFile({ target, moduleName: targetModule })
  ) {
    return undefined;
  }

  return `modules/${fileModule} imports "${specifier}", an internal file of modules/${targetModule}. Import only its module class or a service it exports, and get the service through Nest DI.`;
};

export const moduleIsolation = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids a module of the API to import the internals of another module; only its module class and exported services are public.',
    },
    schema: [],
  },
  create(context) {
    const file = getRelativeFile(context);

    return prepareImportVisitor(({ node, specifier }) => {
      const message = getModuleIsolationProblem({ file, specifier });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
