import { relative, sep } from 'node:path';

export const UNIT = {
  APP: 'app',
  APP_SHELL: 'app-shell',
  LAYER: 'layer',
  UI_KIT: 'ui-kit',
  LIB: 'lib',
  CONFIG: 'config',
  CORE: 'core',
  ADAPTER: 'adapter',
  LEGACY: 'legacy',
};

export const LAYER = {
  SURFACES: 'surfaces',
  WIDGETS: 'widgets',
  FEATURES: 'features',
  ENTITIES: 'entities',
};

export const SEGMENT = {
  UI: 'ui',
  API: 'api',
  MODEL: 'model',
  LIB: 'lib',
};

const LAYER_LIST = Object.values(LAYER);
const SHARED_SEGMENT_UNIT = {
  ui: UNIT.UI_KIT,
  lib: UNIT.LIB,
  config: UNIT.CONFIG,
  core: UNIT.CORE,
};
const TOOLING_APP_LIST = ['api', 'e2e', 'storybook'];
const TOOLING_PACKAGE_LIST = ['lint-config', 'stylelint-config', 'typescript-config'];
const SOURCE_DIRECTORY = 'src';
const ROUTE_DIRECTORY = 'app';
const ROUTE_FILE_NAME_LIST = [
  'page',
  'layout',
  'template',
  'loading',
  'error',
  'global-error',
  'not-found',
  'forbidden',
  'unauthorized',
  'default',
  'route',
  'opengraph-image',
  'twitter-image',
  'icon',
  'apple-icon',
  'sitemap',
  'robots',
  'manifest',
];
const ROUTE_FILE_PATTERN = new RegExp(
  `^(?:${ROUTE_FILE_NAME_LIST.join('|')})\\.(?:tsx?|jsx?)$`,
  'u',
);
const PROXY_ENTRY_PATTERN = /^proxy\.(?:ts|js)$/u;
const NEXT_CONFIG_PATTERN = /^next\.config\.(?:ts|mts|js|mjs)$/u;
const ROOT_CONFIG_PATTERN = /\.config\.(?:ts|mts|cts)$/u;
const TEST_FILE_PATTERN = /\.(?:test|spec|stories)\.[cm]?[jt]sx?$/u;
const DECLARATION_FILE_PATTERN = /\.d\.[cm]?ts$/u;

export const getRelativeFile = (context) =>
  relative(context.cwd, context.filename).split(sep).join('/');

const getDirectoryAt = (partList, index) =>
  index < partList.length - 1 ? partList.at(index) : undefined;

const checkIsUnder = (partList, directoryList) =>
  directoryList.every((directory, index) => getDirectoryAt(partList, index) === directory);

const checkIsRouteFile = (innerList) => {
  const routeRootList = [[SOURCE_DIRECTORY, ROUTE_DIRECTORY], [ROUTE_DIRECTORY]];

  return (
    routeRootList.some((rootList) => checkIsUnder(innerList, rootList)) &&
    ROUTE_FILE_PATTERN.test(innerList.at(-1))
  );
};

const checkIsProxyEntry = (innerList) => {
  const directoryList = innerList.slice(0, -1);
  const checkIsEntryDirectory =
    directoryList.length === 0 ||
    (directoryList.length === 1 && directoryList.at(0) === SOURCE_DIRECTORY);

  return checkIsEntryDirectory && PROXY_ENTRY_PATTERN.test(innerList.at(-1));
};

const prepareAppLocation = (name, innerList) => ({
  unit: UNIT.APP,
  name,
  routeFile: checkIsRouteFile(innerList),
  proxyEntry: checkIsProxyEntry(innerList),
  nextConfig: innerList.length === 1 && NEXT_CONFIG_PATTERN.test(innerList.at(0)),
});

const prepareSourceDirectory = (innerList, index) =>
  innerList.at(0) === SOURCE_DIRECTORY ? getDirectoryAt(innerList, index) : undefined;

const prepareLayerLocation = (name, innerList) => {
  const slice = prepareSourceDirectory(innerList, 1);

  return {
    unit: UNIT.LAYER,
    name,
    slice,
    segment: slice === undefined ? undefined : getDirectoryAt(innerList, 2),
  };
};

const preparePackageLocation = (partList) => {
  const [name, sharedSegment] = partList;

  if (name === 'adapters') {
    return { location: { unit: UNIT.ADAPTER, name: sharedSegment }, innerList: partList.slice(2) };
  }

  if (name === 'shared' && Object.hasOwn(SHARED_SEGMENT_UNIT, sharedSegment)) {
    return {
      location: { unit: SHARED_SEGMENT_UNIT[sharedSegment], name: sharedSegment },
      innerList: partList.slice(2),
    };
  }

  const innerList = partList.slice(1);

  if (name === 'ui') {
    return { location: { unit: UNIT.UI_KIT, name }, innerList };
  }

  if (name === 'app-shell') {
    return { location: { unit: UNIT.APP_SHELL, name }, innerList };
  }

  if (LAYER_LIST.includes(name)) {
    return { location: prepareLayerLocation(name, innerList), innerList };
  }

  return { location: { unit: UNIT.LEGACY, name }, innerList };
};

const prepareScopedLocation = (partList) => {
  const [root, name, ...rest] = partList;

  if (root === 'apps' && name !== undefined && rest.length > 0) {
    return TOOLING_APP_LIST.includes(name)
      ? undefined
      : { location: prepareAppLocation(name, rest), innerList: rest };
  }

  if (root === 'packages' && name !== undefined && rest.length > 0) {
    return TOOLING_PACKAGE_LIST.includes(name)
      ? undefined
      : preparePackageLocation(partList.slice(1));
  }

  return undefined;
};

export const getFrontendLocation = (file) => {
  const partList = file.split('/');
  const scoped = prepareScopedLocation(partList);

  if (scoped === undefined) {
    return undefined;
  }

  const { location, innerList } = scoped;
  const fileName = partList.at(-1);

  return {
    ...location,
    innerPath: innerList.join('/'),
    sourceDirectory: prepareSourceDirectory(innerList, 1),
    libName: location.unit === UNIT.LIB ? prepareSourceDirectory(innerList, 1) : undefined,
    rootConfig: ROOT_CONFIG_PATTERN.test(fileName) && !innerList.includes(SOURCE_DIRECTORY),
    testFile: TEST_FILE_PATTERN.test(fileName),
    declarationFile: DECLARATION_FILE_PATTERN.test(fileName),
  };
};

export const getContextLocation = (context) => getFrontendLocation(getRelativeFile(context));

export const checkIsSegment = (location, layerList, segment) =>
  location.unit === UNIT.LAYER && layerList.includes(location.name) && location.segment === segment;

export const checkIsAppShellArea = (location, area) =>
  location.unit === UNIT.APP_SHELL && location.sourceDirectory === area;
