import {
  checkIsApiFile,
  checkIsApiTestFile,
  getRelativeFile,
  prepareImportVisitor,
} from './api-import.mjs';

export const RULE_ID = 'api-boundaries/shared-imports';

const WORKSPACE_SCOPE = '@supertool/';
const ALLOWED_PACKAGE_LIST = ['@supertool/core', '@supertool/config'];
const LEGACY_PACKAGE = '@supertool/shared';

const getPackageName = (specifier) => specifier.split('/').slice(0, 2).join('/');

export const getSharedImportsProblem = ({ file, specifier }) => {
  if (!checkIsApiFile(file) || !specifier.startsWith(WORKSPACE_SCOPE)) {
    return undefined;
  }

  const packageName = getPackageName(specifier);

  if (ALLOWED_PACKAGE_LIST.includes(packageName)) {
    return undefined;
  }

  if (packageName === LEGACY_PACKAGE) {
    if (checkIsApiTestFile(file)) {
      return undefined;
    }

    return `apps/api imports "${specifier}". ${LEGACY_PACKAGE} is a legacy entry that shrinks under a descending limit until ARCH-04 moves its contents to @supertool/core or @supertool/config (T-44).`;
  }

  return `apps/api imports "${specifier}". The API may import only ${ALLOWED_PACKAGE_LIST.join(' and ')} (T-44).`;
};

export const sharedImports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbids apps/api to import any @supertool/* package except @supertool/core and @supertool/config (T-44); its tests may also import the legacy @supertool/shared (T-76).',
    },
    schema: [],
  },
  create(context) {
    const file = getRelativeFile(context);

    return prepareImportVisitor(({ node, specifier }) => {
      const message = getSharedImportsProblem({ file, specifier });

      if (message !== undefined) {
        context.report({ message, node });
      }
    });
  },
};
