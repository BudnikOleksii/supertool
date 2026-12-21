import { getRepoPath, LAYER, parseLayerPath, SEGMENT_LIST_BY_LAYER } from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/slice-segments';

export const BANNED_DIRECTORY_NAME_LIST = [
  'components',
  'hooks',
  'types',
  'utils',
  'helpers',
  'constants',
];

const DECLARATION_FILE_PATTERN = /\.d\.[cm]?ts$/u;
const CHECKED_UNSLICED_LAYER_LIST = [
  LAYER.APP_SHELL,
  LAYER.UI,
  LAYER.LIB,
  LAYER.CONFIG,
  LAYER.CORE,
];

const getBannedDirectoryProblemList = (directoryList) =>
  directoryList
    .filter((directory) => BANNED_DIRECTORY_NAME_LIST.includes(directory))
    .map(
      (directory) =>
        `The directory "${directory}/" is banned at every depth of a layer package: name a directory after its purpose, not its technical form.`,
    );

const getSlicePlacementProblem = (parsed) => {
  const { layer, partList } = parsed;
  const segmentList = SEGMENT_LIST_BY_LAYER[layer];
  const allowed = segmentList.join(', ');

  if (partList.length === 1) {
    if (DECLARATION_FILE_PATTERN.test(partList.at(0))) {
      return undefined;
    }

    return `A file directly under src/ of ${layer} belongs to no slice. Put it into src/<slice>/<segment>/ (${allowed}).`;
  }

  if (partList.length === 2) {
    return `A file directly under the slice "${parsed.slice}" is not allowed. Put it into a segment (${allowed}).`;
  }

  if (!segmentList.includes(parsed.segment)) {
    return `"${parsed.segment}" is not a segment of the ${layer} layer. Allowed: ${allowed}.`;
  }

  return undefined;
};

export const getSliceSegmentProblemList = (repoPath) => {
  const parsed = parseLayerPath(repoPath);

  if (parsed === undefined) {
    return [];
  }

  if (parsed.legacy || (!parsed.sliced && !CHECKED_UNSLICED_LAYER_LIST.includes(parsed.layer))) {
    return [];
  }

  const bannedProblemList = getBannedDirectoryProblemList(parsed.partList.slice(0, -1));

  if (!parsed.sliced) {
    return bannedProblemList;
  }

  const placementProblem = getSlicePlacementProblem(parsed);

  return placementProblem === undefined
    ? bannedProblemList
    : [placementProblem, ...bannedProblemList];
};

export const sliceSegments = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids directories that are not segments of the layer, the banned directory names and files outside a segment.',
    },
    schema: [],
  },
  create(context) {
    const problemList = getSliceSegmentProblemList(getRepoPath(context));

    if (problemList.length === 0) {
      return {};
    }

    return {
      Program(node) {
        problemList.forEach((message) => {
          context.report({ message, node });
        });
      },
    };
  },
};
