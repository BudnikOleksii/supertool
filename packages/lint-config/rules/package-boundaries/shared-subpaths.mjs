import { prepareImportVisitor } from './import-visitor.mjs';
import { PACKAGE_TYPE } from './package-map.mjs';

export const RULE_ID = 'package-boundaries/shared-subpaths';

const { UI, CORE, LIB, SURFACES, WIDGETS, FEATURES, ENTITIES, TOOLING_APP } = PACKAGE_TYPE;

const PRIMITIVES_PATTERN = /^src\/primitives(?:\/|$)/u;
const STRICT_CONTEXT_PATTERN = /^src\/strict-context(?:\/|$)/u;
const PORTS_CONTEXT_PATTERN = /^src\/ports-context(?:\/|$)/u;
const SLICE_UI_SEGMENT_PATTERN = /^src\/[^/]+\/ui\/./u;
const SLICE_SEGMENT_PATTERN = /^src\/[^/]+\/(?<segment>[^/]+)\//u;

const SLICE_LAYER_TYPE_LIST = [SURFACES, WIDGETS, FEATURES, ENTITIES];
const STORYBOOK_SLICE_TYPE_LIST = [ENTITIES, FEATURES, WIDGETS];
const PORTS_CONTEXT_FREE_SEGMENT_LIST = ['model', 'lib'];
const UI_SEGMENT = 'ui';

const formatTarget = (target) => [target.name, target.subpath].filter(Boolean).join('/');

const getUiProblem = (target) => {
  if (target.type === CORE && !PRIMITIVES_PATTERN.test(target.subpath)) {
    return `@supertool/ui imports ${formatTarget(target)}; from core it may import only src/primitives. A design-system component gets data through props and reports through callbacks.`;
  }

  if (target.type === LIB && !STRICT_CONTEXT_PATTERN.test(target.subpath)) {
    return `@supertool/ui imports ${formatTarget(target)}; from lib it may import only src/strict-context.`;
  }

  return undefined;
};

const getStorybookProblem = (target) => {
  if (
    STORYBOOK_SLICE_TYPE_LIST.includes(target.type) &&
    !SLICE_UI_SEGMENT_PATTERN.test(target.subpath)
  ) {
    return `Storybook imports ${formatTarget(target)}; from ${target.name} it may import only the ui segment of a slice (src/<slice>/ui/<file>, T-55).`;
  }

  return undefined;
};

const getSegment = (subpath) => SLICE_SEGMENT_PATTERN.exec(subpath)?.groups.segment;

const getPortsContextProblem = ({ importer, target }) => {
  if (target.type !== LIB || !PORTS_CONTEXT_PATTERN.test(target.subpath)) {
    return undefined;
  }

  if (importer.type === SURFACES) {
    return `A surface imports ${formatTarget(target)}; a surface only passes ports through and never reads the ports context.`;
  }

  const segment = getSegment(importer.subpath);

  if (PORTS_CONTEXT_FREE_SEGMENT_LIST.includes(segment)) {
    return `A ${segment} segment imports ${formatTarget(target)}; model and lib receive ports as explicit parameters.`;
  }

  if (importer.type === ENTITIES && segment === UI_SEGMENT) {
    return `An entity ui segment imports ${formatTarget(target)}; entity atoms take domain data through props.`;
  }

  return undefined;
};

export const getSharedSubpathProblem = ({ importer, target }) => {
  if (importer?.type === UI) {
    return getUiProblem(target);
  }

  if (importer?.type === TOOLING_APP) {
    return getStorybookProblem(target);
  }

  if (SLICE_LAYER_TYPE_LIST.includes(importer?.type)) {
    return getPortsContextProblem({ importer, target });
  }

  return undefined;
};

export const sharedSubpaths = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids the sub-path imports that a package edge cannot express (target-architecture §2, "Narrowings").',
    },
    schema: [],
  },
  create(context) {
    return prepareImportVisitor(context, ({ importer, target, node }) => {
      const message = getSharedSubpathProblem({ importer, target });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
