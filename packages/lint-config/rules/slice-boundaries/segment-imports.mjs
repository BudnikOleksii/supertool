import { checkIsTestFile } from '../package-boundaries/package-map.mjs';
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
const CONFIG = '@supertool/config';
const PRIMITIVES_PATH = '@supertool/core/src/primitives';
const LIB_ALLOWED_LIST = [PRIMITIVES_PATH, CONFIG];
const MODEL_ALLOWED_LIST = [
  PRIMITIVES_PATH,
  CONFIG,
  '@supertool/core/src/app-error',
  '@supertool/core/src/api-contract',
  PORTS_PATH,
  'zod',
  'zustand',
];
const API_ALLOWED_LIST = [
  'react',
  'server-only',
  'next/cache',
  'next-intl',
  'zod',
  '@supertool/core',
  CONFIG,
  '@supertool/lib/src/action-state',
  '@supertool/lib/src/i18n-navigation',
];
const UI_ALLOWED_LIST = [
  ...REACT_PACKAGE_LIST,
  ...NEXT_PACKAGE_LIST,
  'next-themes',
  'react-hook-form',
  '@hookform/resolvers',
  'lucide-react',
  'recharts',
  '@supertool/core',
  CONFIG,
  '@supertool/lib',
  UI_KIT,
];
const TEST_RUNNER = 'vitest';
const PORT_FAKES = '@supertool/port-fakes';
const TEST_ALLOWED_LIST_BY_SEGMENT = {
  [SEGMENT.UI]: [TEST_RUNNER, PORT_FAKES, '@testing-library'],
  [SEGMENT.API]: [TEST_RUNNER, PORT_FAKES],
  [SEGMENT.MODEL]: [TEST_RUNNER],
  [SEGMENT.LIB]: [TEST_RUNNER],
};
const UI_FORBIDDEN_LIST = ['next/headers', 'next/cache', 'better-auth'];
const HEY_API_PREFIX = '@hey-api/';
const NEXT_HEADERS = 'next/headers';
const NEXT_INTL = 'next-intl';
const API_LOWER_SEGMENT_LIST = [SEGMENT.API, SEGMENT.MODEL];

const checkMatchesAny = (specifier, packageList) =>
  packageList.some((packageName) => checkIsPackageOrSubpath(specifier, packageName));

const checkIsAdapter = (specifier) => specifier.startsWith(ADAPTER_PREFIX);

const getLowerSliceSegment = (target) =>
  target?.viaPackage === true && target.sliced ? target.segment : undefined;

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

const getLibReason = () => undefined;

const SEGMENT_RULE_BY_SEGMENT = {
  [SEGMENT.UI]: { getReason: getUiReason, allowedList: UI_ALLOWED_LIST },
  [SEGMENT.API]: { getReason: getApiReason, allowedList: API_ALLOWED_LIST },
  [SEGMENT.MODEL]: { getReason: getModelReason, allowedList: MODEL_ALLOWED_LIST },
  [SEGMENT.LIB]: { getReason: getLibReason, allowedList: LIB_ALLOWED_LIST },
};

const getUnlistedReason = ({ specifier, segment, allowedList, target, testFile }) => {
  if (target?.sliced === true && segment !== SEGMENT.LIB) {
    return undefined;
  }

  const testAllowedList = testFile ? TEST_ALLOWED_LIST_BY_SEGMENT[segment] : [];

  return checkMatchesAny(specifier, [...allowedList, ...testAllowedList])
    ? undefined
    : `it is not in the list of what ${segment} may import`;
};

export const getSegmentImportProblem = ({ repoPath, specifier, typeOnly, valueNameList }) => {
  const from = parseLayerPath(repoPath);
  const segmentRule = SEGMENT_RULE_BY_SEGMENT[from?.segment];

  if (segmentRule === undefined || checkIsRelativeSpecifier(specifier)) {
    return undefined;
  }

  const target = resolveSpecifier({ specifier, repoPath });

  if (target?.layer === from.layer && target.slice === from.slice) {
    return undefined;
  }

  const { getReason, allowedList } = segmentRule;
  const reason =
    getReason({ specifier, typeOnly, valueNameList, lowerSegment: getLowerSliceSegment(target) }) ??
    getUnlistedReason({
      specifier,
      segment: from.segment,
      allowedList,
      target,
      testFile: checkIsTestFile(repoPath),
    });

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
    docs: { description: 'Holds the external imports of a segment to its row of §3.' },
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
