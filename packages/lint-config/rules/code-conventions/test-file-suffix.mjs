import { getWorkspaceFile, reportOnProgram } from './workspace-file.mjs';

export const RULE_ID = 'code-conventions/test-file-suffix';

const API_PACKAGE_PATH = 'apps/api';
const E2E_PACKAGE_PATH = 'apps/e2e';
const TEST_SUFFIX_PATTERN = /\.test\.[cm]?[jt]sx?$/u;
const SPEC_SUFFIX_PATTERN = /\.spec\.[cm]?[jt]sx?$/u;

export const getTestSuffixProblem = ({ packagePath, fileName }) => {
  if (packagePath === E2E_PACKAGE_PATH) {
    return undefined;
  }

  if (packagePath === API_PACKAGE_PATH) {
    return TEST_SUFFIX_PATTERN.test(fileName)
      ? `"${fileName}": a test in apps/api is named *.spec.ts.`
      : undefined;
  }

  return SPEC_SUFFIX_PATTERN.test(fileName)
    ? `"${fileName}": a test in the frontend apps and packages is named *.test.ts(x); *.spec.ts belongs to apps/api and the Playwright specs of apps/e2e.`
    : undefined;
};

export const testFileSuffix = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Forbids *.test.* in apps/api and *.spec.* in the other apps and packages.',
    },
    schema: [],
  },
  create(context) {
    const workspaceFile = getWorkspaceFile(context);
    const problem = workspaceFile === undefined ? undefined : getTestSuffixProblem(workspaceFile);

    return problem === undefined ? {} : reportOnProgram(context, problem);
  },
};
