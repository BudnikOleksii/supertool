import { getWorkspaceFile, reportOnProgram } from './workspace-file.mjs';

export const RULE_ID = 'code-conventions/directory-case';

const KEBAB_CASE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const ROUTE_SEGMENT_PATTERN =
  /^(?:\[{1,2}(?:\.{3})?[A-Za-z][A-Za-z0-9]*\]{1,2}|\([a-z0-9]+(?:-[a-z0-9]+)*\)|@[a-z0-9]+(?:-[a-z0-9]+)*)$/u;
const HIDDEN_DIRECTORY_PREFIX = '.';
const ROUTE_ROOT = ['src', 'app'];

const getRouteStartIndex = (directoryList) => {
  const index = directoryList.findIndex(
    (directory, position) =>
      directory === ROUTE_ROOT[0] && directoryList[position + 1] === ROUTE_ROOT[1],
  );

  return index === -1 ? Number.POSITIVE_INFINITY : index + ROUTE_ROOT.length;
};

export const getBadDirectoryList = (directoryList) => {
  const routeStartIndex = getRouteStartIndex(directoryList);

  return directoryList.filter(
    (directory, position) =>
      !KEBAB_CASE_PATTERN.test(directory) &&
      !directory.startsWith(HIDDEN_DIRECTORY_PREFIX) &&
      !(position >= routeStartIndex && ROUTE_SEGMENT_PATTERN.test(directory)),
  );
};

export const directoryCase = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbids a directory name in apps/ or packages/ that is not kebab-case.' },
    schema: [],
  },
  create(context) {
    const workspaceFile = getWorkspaceFile(context);

    if (workspaceFile === undefined) {
      return {};
    }

    const badDirectoryList = getBadDirectoryList(workspaceFile.directoryList);

    if (badDirectoryList.length === 0) {
      return {};
    }

    return reportOnProgram(
      context,
      `Directory names are kebab-case: rename ${badDirectoryList.map((directory) => `"${directory}"`).join(', ')}. Only Next.js route segments under src/app ([param], (group), @slot) and hidden directories are exempt.`,
    );
  },
};
