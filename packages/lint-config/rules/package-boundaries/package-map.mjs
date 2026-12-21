export const PACKAGE_TYPE = {
  APP: 'app',
  LEGACY_APP: 'legacy-app',
  APP_SHELL: 'app-shell',
  SURFACES: 'surfaces',
  WIDGETS: 'widgets',
  FEATURES: 'features',
  ENTITIES: 'entities',
  UI: 'ui',
  LIB: 'lib',
  CONFIG: 'config',
  CORE: 'core',
  ADAPTER: 'adapter',
  TEST_TOOLING: 'test-tooling',
  TOOLING_APP: 'tooling-app',
  E2E_APP: 'e2e-app',
  API_APP: 'api-app',
  TOOLING: 'tooling',
};

const {
  APP,
  LEGACY_APP,
  APP_SHELL,
  SURFACES,
  WIDGETS,
  FEATURES,
  ENTITIES,
  UI,
  LIB,
  CONFIG,
  CORE,
  ADAPTER,
  TEST_TOOLING,
  TOOLING_APP,
  E2E_APP,
  API_APP,
  TOOLING,
} = PACKAGE_TYPE;

export const ADAPTER_NAME_PREFIX = '@supertool/adapter-';

export const PACKAGE_TYPE_BY_NAME = {
  '@supertool/money-tracker': LEGACY_APP,
  '@supertool/app-shell': APP_SHELL,
  '@supertool/surfaces': SURFACES,
  '@supertool/widgets': WIDGETS,
  '@supertool/features': FEATURES,
  '@supertool/entities': ENTITIES,
  '@supertool/ui': UI,
  '@supertool/lib': LIB,
  '@supertool/config': CONFIG,
  '@supertool/core': CORE,
  '@supertool/port-fakes': TEST_TOOLING,
  '@supertool/storybook': TOOLING_APP,
  '@supertool/e2e': E2E_APP,
  '@supertool/api': API_APP,
  '@supertool/lint-config': TOOLING,
  '@supertool/stylelint-config': TOOLING,
  '@supertool/typescript-config': TOOLING,
  '@supertool/afk': TOOLING,
  '@supertool/ops-scripts': TOOLING,
  supertool: TOOLING,
};

const LAYER_TEST_EDGE = { testImportList: [TEST_TOOLING] };

export const EDGE_MAP = {
  [APP]: { importList: [SURFACES, APP_SHELL, CONFIG] },
  [LEGACY_APP]: {
    importList: [APP_SHELL, SURFACES, WIDGETS, FEATURES, ENTITIES, UI, LIB, CONFIG, CORE],
    ...LAYER_TEST_EDGE,
  },
  [APP_SHELL]: {
    importList: [WIDGETS, FEATURES, ENTITIES, UI, LIB, CONFIG, CORE, ADAPTER],
    ...LAYER_TEST_EDGE,
  },
  [SURFACES]: {
    importList: [WIDGETS, FEATURES, ENTITIES, UI, LIB, CONFIG, CORE],
    ...LAYER_TEST_EDGE,
  },
  [WIDGETS]: { importList: [FEATURES, ENTITIES, UI, LIB, CONFIG, CORE], ...LAYER_TEST_EDGE },
  [FEATURES]: { importList: [ENTITIES, UI, LIB, CONFIG, CORE], ...LAYER_TEST_EDGE },
  [ENTITIES]: { importList: [UI, LIB, CONFIG, CORE], ...LAYER_TEST_EDGE },
  [UI]: { importList: [CORE, LIB] },
  [LIB]: { importList: [CORE, CONFIG] },
  [CONFIG]: { importList: [CORE] },
  [CORE]: { importList: [] },
  [ADAPTER]: { importList: [CORE] },
  [TEST_TOOLING]: { importList: [CORE] },
  [TOOLING_APP]: { importList: [UI, ENTITIES, FEATURES, WIDGETS, LIB, TEST_TOOLING] },
  [E2E_APP]: { importList: [], declareList: [APP, LEGACY_APP, API_APP] },
  [API_APP]: { importList: [CONFIG, CORE] },
  [TOOLING]: { importList: [] },
};

const TOOL_APP_DIRECTORY_PATTERN = /^apps\/[^/]+$/u;

export const getPackageType = (packageName, directory) => {
  if (packageName !== undefined && Object.hasOwn(PACKAGE_TYPE_BY_NAME, packageName)) {
    return PACKAGE_TYPE_BY_NAME[packageName];
  }

  if (packageName?.startsWith(ADAPTER_NAME_PREFIX)) {
    return ADAPTER;
  }

  return TOOL_APP_DIRECTORY_PATTERN.test(directory ?? '') ? APP : undefined;
};

const getEdge = (importerType) => ({
  importList: [],
  testImportList: [],
  declareList: [],
  ...EDGE_MAP[importerType],
});

export const IMPORT_VERDICT = {
  ALLOWED: 'allowed',
  FORBIDDEN: 'forbidden',
  TEST_ONLY: 'test-only',
};

export const getImportVerdict = ({ importerType, targetType, isTestFile }) => {
  const { importList, testImportList } = getEdge(importerType);

  if (targetType === TOOLING || importList.includes(targetType)) {
    return IMPORT_VERDICT.ALLOWED;
  }

  if (testImportList.includes(targetType)) {
    return isTestFile ? IMPORT_VERDICT.ALLOWED : IMPORT_VERDICT.TEST_ONLY;
  }

  return IMPORT_VERDICT.FORBIDDEN;
};

export const DEV_DEPENDENCY_SECTION = 'devDependencies';

export const getDeclareVerdict = ({ importerType, targetType, section }) => {
  const { importList, testImportList, declareList } = getEdge(importerType);

  if ([TOOLING, ...importList, ...declareList].includes(targetType)) {
    return IMPORT_VERDICT.ALLOWED;
  }

  if (testImportList.includes(targetType)) {
    return section === DEV_DEPENDENCY_SECTION ? IMPORT_VERDICT.ALLOWED : IMPORT_VERDICT.TEST_ONLY;
  }

  return IMPORT_VERDICT.FORBIDDEN;
};

const TEST_FILE_PATTERN = /\.(?:test|spec)\.[cm]?[jt]sx?$/u;

export const checkIsTestFile = (path) => TEST_FILE_PATTERN.test(path);
