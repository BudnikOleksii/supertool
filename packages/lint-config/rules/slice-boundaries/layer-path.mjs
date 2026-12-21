import { posix, relative, sep } from 'node:path';

export const LAYER = {
  FEATURES: 'features',
  ENTITIES: 'entities',
  WIDGETS: 'widgets',
  SURFACES: 'surfaces',
  APP_SHELL: 'app-shell',
  UI: 'ui',
  LIB: 'lib',
  CONFIG: 'config',
  CORE: 'core',
};

export const SEGMENT = {
  UI: 'ui',
  API: 'api',
  MODEL: 'model',
  LIB: 'lib',
};

export const SEGMENT_ORDER_LIST = [SEGMENT.UI, SEGMENT.API, SEGMENT.MODEL, SEGMENT.LIB];

export const SEGMENT_LIST_BY_LAYER = {
  [LAYER.FEATURES]: SEGMENT_ORDER_LIST,
  [LAYER.ENTITIES]: SEGMENT_ORDER_LIST,
  [LAYER.WIDGETS]: [SEGMENT.UI, SEGMENT.MODEL, SEGMENT.LIB],
  [LAYER.SURFACES]: [SEGMENT.UI, SEGMENT.LIB],
};

export const LAYER_PACKAGE_LIST = [
  { layer: LAYER.FEATURES, directory: 'packages/features', name: '@supertool/features' },
  { layer: LAYER.ENTITIES, directory: 'packages/entities', name: '@supertool/entities' },
  { layer: LAYER.WIDGETS, directory: 'packages/widgets', name: '@supertool/widgets' },
  { layer: LAYER.SURFACES, directory: 'packages/surfaces', name: '@supertool/surfaces' },
  { layer: LAYER.APP_SHELL, directory: 'packages/app-shell', name: '@supertool/app-shell' },
  { layer: LAYER.UI, directory: 'packages/shared/ui', name: '@supertool/ui' },
  { layer: LAYER.UI, directory: 'packages/ui', name: '@supertool/ui', legacy: true },
  { layer: LAYER.LIB, directory: 'packages/shared/lib', name: '@supertool/lib' },
  { layer: LAYER.CONFIG, directory: 'packages/shared/config', name: '@supertool/config' },
  { layer: LAYER.CORE, directory: 'packages/shared/core', name: '@supertool/core' },
];

const SOURCE_DIRECTORY = 'src';
const RELATIVE_PREFIX_LIST = ['./', '../'];
const RELATIVE_SPECIFIER_LIST = ['.', '..'];

export const checkIsSlicedLayer = (layer) => Object.hasOwn(SEGMENT_LIST_BY_LAYER, layer);

export const getRepoPath = (context) =>
  relative(context.cwd, context.filename).split(sep).join('/');

export const parseLayerPath = (repoPath) => {
  const layerPackage = LAYER_PACKAGE_LIST.find(({ directory }) =>
    repoPath.startsWith(`${directory}/${SOURCE_DIRECTORY}/`),
  );

  if (layerPackage === undefined) {
    return undefined;
  }

  const partList = repoPath
    .slice(`${layerPackage.directory}/${SOURCE_DIRECTORY}/`.length)
    .split('/')
    .filter((part) => part.length > 0);
  const sliced = checkIsSlicedLayer(layerPackage.layer);

  return {
    layer: layerPackage.layer,
    packageDirectory: layerPackage.directory,
    legacy: layerPackage.legacy === true,
    sliced,
    partList,
    slice: sliced && partList.length > 1 ? partList.at(0) : undefined,
    segment: sliced && partList.length > 2 ? partList.at(1) : undefined,
    inSegmentList: sliced && partList.length > 2 ? partList.slice(2) : [],
  };
};

export const checkIsRelativeSpecifier = (specifier) =>
  RELATIVE_SPECIFIER_LIST.includes(specifier) ||
  RELATIVE_PREFIX_LIST.some((prefix) => specifier.startsWith(prefix));

export const getLayerPackageOfSpecifier = (specifier) =>
  LAYER_PACKAGE_LIST.find(({ name }) => specifier === name || specifier.startsWith(`${name}/`));

export const resolveSpecifier = ({ specifier, repoPath }) => {
  if (checkIsRelativeSpecifier(specifier)) {
    const resolvedPath = posix.normalize(posix.join(posix.dirname(repoPath), specifier));

    return { viaPackage: false, ...parseLayerPath(resolvedPath) };
  }

  const layerPackage = getLayerPackageOfSpecifier(specifier);

  if (layerPackage === undefined) {
    return undefined;
  }

  const subpath = specifier.slice(layerPackage.name.length);
  const parsed = parseLayerPath(`${layerPackage.directory}${subpath}`);

  if (parsed === undefined) {
    return {
      viaPackage: true,
      layer: layerPackage.layer,
      packageDirectory: layerPackage.directory,
      sliced: checkIsSlicedLayer(layerPackage.layer),
      partList: undefined,
      inSegmentList: [],
    };
  }

  return { viaPackage: true, ...parsed };
};

export const getPackageName = (specifier) => {
  const partList = specifier.split('/');

  return specifier.startsWith('@') ? partList.slice(0, 2).join('/') : partList.at(0);
};

export const checkIsPackageOrSubpath = (specifier, packageName) =>
  specifier === packageName || specifier.startsWith(`${packageName}/`);

export const convertToKebabCase = (name) =>
  name
    .replaceAll(/(?<lower>[a-z0-9])(?<upper>[A-Z])/gu, '$<lower>-$<upper>')
    .replaceAll(/(?<upper>[A-Z])(?<next>[A-Z][a-z])/gu, '$<upper>-$<next>')
    .toLowerCase();

export const getFileStem = (fileName) => fileName.split('.').at(0);
