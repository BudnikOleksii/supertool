import { getWorkspaceFile, reportOnProgram } from './workspace-file.mjs';

export const RULE_ID = 'code-conventions/pascal-case-file';

const PASCAL_CASE_START_PATTERN = /^[A-Z]/u;
const COMPONENT_FILE_EXTENSION = '.tsx';

export const checkIsMisnamedPascalCaseFile = (fileName) =>
  PASCAL_CASE_START_PATTERN.test(fileName) && !fileName.endsWith(COMPONENT_FILE_EXTENSION);

export const pascalCaseFile = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids a PascalCase file name for anything but a component file (.tsx) and its co-located test and story.',
    },
    schema: [],
  },
  create(context) {
    const workspaceFile = getWorkspaceFile(context);

    if (workspaceFile === undefined || !checkIsMisnamedPascalCaseFile(workspaceFile.fileName)) {
      return {};
    }

    return reportOnProgram(
      context,
      `"${workspaceFile.fileName}" is PascalCase but not a component file. PascalCase is for a .tsx component and its co-located .test.tsx and .stories.tsx; name this file in kebab-case.`,
    );
  },
};
