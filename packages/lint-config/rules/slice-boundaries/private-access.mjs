import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { prepareImportVisitor } from './import-source.mjs';
import {
  convertToKebabCase,
  getFileStem,
  getRepoPath,
  parseLayerPath,
  resolveSpecifier,
} from './layer-path.mjs';

export const RULE_ID = 'slice-boundaries/private-access';

const SOURCE_DIRECTORY = 'src';

export const prepareSegmentFileLister = (cwd) => (segmentPath) => {
  try {
    return readdirSync(join(cwd, segmentPath), { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
};

const getOwnerKey = (fileName) => convertToKebabCase(getFileStem(fileName));

export const getPrivateAccessProblem = ({ repoPath, specifier, listSegmentFileNames }) => {
  const from = parseLayerPath(repoPath);

  if (from?.segment === undefined) {
    return undefined;
  }

  const target = resolveSpecifier({ specifier, repoPath });

  if (
    target?.layer !== from.layer ||
    target.slice !== from.slice ||
    target.segment === undefined ||
    target.inSegmentList.length < 2
  ) {
    return undefined;
  }

  const [privateDirectory] = target.inSegmentList;
  const sameSegment = target.segment === from.segment;

  if (
    sameSegment &&
    from.inSegmentList.length > 1 &&
    from.inSegmentList.at(0) === privateDirectory
  ) {
    return undefined;
  }

  const segmentPath = [from.packageDirectory, SOURCE_DIRECTORY, from.slice, target.segment].join(
    '/',
  );
  const ownerExists = listSegmentFileNames(segmentPath).some(
    (fileName) => getOwnerKey(fileName) === privateDirectory,
  );

  if (!ownerExists && sameSegment) {
    return undefined;
  }

  if (
    ownerExists &&
    sameSegment &&
    from.inSegmentList.length === 1 &&
    getOwnerKey(from.inSegmentList.at(0)) === privateDirectory
  ) {
    return undefined;
  }

  const owner = ownerExists
    ? `the public file it is named after in ${target.segment}/`
    : `the ${target.segment} segment`;

  return `"${specifier}" reaches into the private directory ${target.segment}/${privateDirectory}/, which belongs to ${owner}. Import the public file instead.`;
};

export const privateAccess = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids importing a private directory of a slice from anywhere except its owner file or the directory itself.',
    },
    schema: [],
  },
  create(context) {
    const repoPath = getRepoPath(context);

    if (parseLayerPath(repoPath)?.segment === undefined) {
      return {};
    }

    const listSegmentFileNames = prepareSegmentFileLister(context.cwd);

    return prepareImportVisitor(({ specifier, node }) => {
      const message = getPrivateAccessProblem({ repoPath, specifier, listSegmentFileNames });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
