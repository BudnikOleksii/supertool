const GENERATED_DIR_LIST = [
  'packages/shared/src/generated/',
  'packages/shared/core/src/api-contract/',
  'packages/adapters/backend-api/src/generated/',
];
const EMPTY_LENGTH = 0;

const buildCommandList = (fileList, commandList) => {
  const targetList = fileList.filter(
    (file) => !GENERATED_DIR_LIST.some((generatedDir) => file.includes(generatedDir)),
  );
  if (targetList.length === EMPTY_LENGTH) {
    return [];
  }
  const files = targetList.join(' ');
  return commandList.map((command) => `${command} ${files}`);
};

const lintStagedConfig = {
  '*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}': (fileList) =>
    buildCommandList(fileList, [
      'oxfmt --write --no-error-on-unmatched-pattern',
      'oxlint --fix --no-error-on-unmatched-pattern',
    ]),
  '*.{json,md}': (fileList) =>
    buildCommandList(fileList, ['oxfmt --write --no-error-on-unmatched-pattern']),
  '*.{scss,css}': (fileList) => buildCommandList(fileList, ['stylelint --fix']),
};

export default lintStagedConfig;
