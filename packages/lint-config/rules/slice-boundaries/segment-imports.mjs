import { getImportedName, prepareImportVisitor } from './import-source.mjs';
import {
  checkIsPackageOrSubpath,
  checkIsRelativeSpecifier,
  getRepoPath,
  parseLayerPath,
  resolveSpecifier,
  SEGMENT,
} from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/segment-imports';

export const WHOLE_MODULE = '*';

const REACT_PACKAGE_LIST = ['react', 'react-dom'];
const NEXT_PACKAGE_LIST = ['next', 'next-intl'];
const REACT_CACHE = 'cache';
const PORTS_PATH = '@supertool/core/src/ports';
const PORTS_CONTEXT_PATH = '@supertool/lib/src/ports-context';
const UI_KIT = '@supertool/ui';
const ADAPTER_PREFIX = '@supertool/adapter-';
const LIB_ALLOWED_LIST = ['@supertool/core/src/primitives', '@supertool/config'];
const UI_FORBIDDEN_LIST = ['next/headers', 'next/cache', 'better-auth'];
const HEY_API_PREFIX = '@hey-api/';
const NEXT_HEADERS = 'next/headers';
const NEXT_INTL = 'next-intl';
const API_LOWER_SEGMENT_LIST = [SEGMENT.API, SEGMENT.MODEL];

const checkMatchesAny = (specifier, packageList) =>
  packageList.some((packageName) => checkIsPackageOrSubpath(specifier, packageName));

const checkIsAdapter = (specifier) => specifier.startsWith(ADAPTER_PREFIX);

const getLowerSliceSegment = ({ specifier, repoPath, from }) => {
  const target = resolveSpecifier({ specifier, repoPath });

  if (target?.viaPackage !== true || !target.sliced || target.segment === undefined) {
    return undefined;
  }

  if (target.layer === from.layer && target.slice === from.slice) {
    return undefined;
  }

  return target.segment;
};

const getModelReason = ({ specifier, typeOnly, lowerSegment }) => {
  if (checkMatchesAny(specifier, [...REACT_PACKAGE_LIST, ...NEXT_PACKAGE_LIST, UI_KIT])) {
    return 'model never sees React, Next.js or next-intl';
  }

  if (checkIsPackageOrSubpath(specifier, PORTS_CONTEXT_PATH)) {
    return 'model never reads the port container';
  }

  if (!typeOnly && checkIsPackageOrSubpath(specifier, PORTS_PATH)) {
    return 'model may name a port type, but never import a port value';
  }

  if (lowerSegment !== undefined && lowerSegment !== SEGMENT.MODEL) {
    return `model imports only the model segment of a lower layer, not ${lowerSegment}`;
  }

  return undefined;
};

const getLibReason = ({ specifier }) =>
  checkMatchesAny(specifier, LIB_ALLOWED_LIST)
    ? undefined
    : `lib imports only ${LIB_ALLOWED_LIST.join(' and ')}`;

const checkIsReactHookOrComponentImport = ({ specifier, valueNameList }) =>
  checkMatchesAny(specifier, REACT_PACKAGE_LIST) &&
  valueNameList.some((name) => !(specifier === 'react' && name === REACT_CACHE));

const getApiReason = ({ specifier, typeOnly, valueNameList, lowerSegment }) => {
  if (checkIsReactHookOrComponentImport({ specifier, valueNameList })) {
    return 'api takes only cache from React, no components or hooks';
  }

  if (checkIsPackageOrSubpath(specifier, NEXT_HEADERS)) {
    return 'api never reads next/headers; the composition root does';
  }

  if (!typeOnly && specifier === NEXT_INTL) {
    return 'api uses next-intl/server, not the next-intl hooks';
  }

  if (checkIsPackageOrSubpath(specifier, PORTS_CONTEXT_PATH)) {
    return 'api takes ports as a parameter, never from the port container';
  }

  if (checkIsAdapter(specifier)) {
    return 'api never imports an adapter';
  }

  if (!typeOnly && checkIsPackageOrSubpath(specifier, UI_KIT)) {
    return 'api holds no React components';
  }

  if (!typeOnly && lowerSegment !== undefined && !API_LOWER_SEGMENT_LIST.includes(lowerSegment)) {
    return `api imports only the api and model segments of a lower layer, not ${lowerSegment}`;
  }

  return undefined;
};

const getUiReason = ({ specifier }) => {
  if (checkIsAdapter(specifier)) {
    return 'ui never imports an adapter';
  }

  if (checkMatchesAny(specifier, UI_FORBIDDEN_LIST) || specifier.startsWith(HEY_API_PREFIX)) {
    return 'ui never imports next/headers, next/cache or a vendor SDK';
  }

  return undefined;
};

const REASON_GETTER_BY_SEGMENT = {
  [SEGMENT.UI]: getUiReason,
  [SEGMENT.API]: getApiReason,
  [SEGMENT.MODEL]: getModelReason,
  [SEGMENT.LIB]: getLibReason,
};

export const getSegmentImportProblem = ({ repoPath, specifier, typeOnly, valueNameList }) => {
  const from = parseLayerPath(repoPath);
  const getReason = REASON_GETTER_BY_SEGMENT[from?.segment];

  if (getReason === undefined || checkIsRelativeSpecifier(specifier)) {
    return undefined;
  }

  const lowerSegment = getLowerSliceSegment({ specifier, repoPath, from });
  const target = resolveSpecifier({ specifier, repoPath });

  if (target?.layer === from.layer && target.slice === from.slice) {
    return undefined;
  }

  const reason = getReason({ specifier, typeOnly, valueNameList, lowerSegment });

  if (reason === undefined) {
    return undefined;
  }

  return `The ${from.segment} segment must not import "${specifier}": ${reason} (§3 of the target architecture).`;
};

export const getValueNameList = (declaration) => {
  if (declaration.type !== 'ImportDeclaration') {
    return [WHOLE_MODULE];
  }

  if (declaration.importKind === 'type') {
    return [];
  }

  if (declaration.specifiers.length === 0) {
    return [WHOLE_MODULE];
  }

  return declaration.specifiers
    .filter((specifier) => specifier.importKind !== 'type')
    .map((specifier) =>
      specifier.type === 'ImportSpecifier' ? getImportedName(specifier) : WHOLE_MODULE,
    );
};

export const segmentImports = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids the external imports that a segment may not use.' },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    if (parseLayerPath(repoPath)?.segment === undefined) {
      return {};
    }

    return prepareImportVisitor(({ specifier, node, declaration, typeOnly }) => {
      const message = getSegmentImportProblem({
        repoPath,
        specifier,
        typeOnly,
        valueNameList: typeOnly ? [] : getValueNameList(declaration),
      });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
