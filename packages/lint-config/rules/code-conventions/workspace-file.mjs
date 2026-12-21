import { getRepoPath } from '../slice-boundaries/layer-path.mjs';

const WORKSPACE_ROOT_LIST = ['apps', 'packages'];

export const parseWorkspaceFile = (repoPath) => {
  const partList = repoPath.split('/');
  const [root, packageDirectory] = partList;

  if (!WORKSPACE_ROOT_LIST.includes(root) || partList.length < 3) {
    return undefined;
  }

  return {
    packagePath: `${root}/${packageDirectory}`,
    directoryList: partList.slice(2, -1),
    fileName: partList.at(-1),
  };
};

export const getWorkspaceFile = (context) => parseWorkspaceFile(getRepoPath(context));

export const reportOnProgram = (context, message) => ({
  Program(node) {
    context.report({ message, node });
  },
});
