import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { exit, stderr, stdout } from 'node:process';
import { URL } from 'node:url';

import { parseConstantValueList } from './ops/constant-list.mjs';

const WORKSPACE_ROOT_LIST = ['apps', 'packages'];
const REFERENCE_LOCALE = 'en';
const LOCALE_CONSTANT_NAME = 'LOCALE_CODE_LIST';
// Used only when LOCALE_CODE_LIST cannot be read: the check fails then, and it still reports an absent uk/.
const UNREADABLE_CONSTANT_LOCALE_LIST = ['en', 'uk'];
const SWITCHER_NAMESPACE = 'appFrame';
const SWITCHER_FILE_NAME = 'app-frame.json';
const REPO_ROOT_URL = new URL('../', import.meta.url);
const SWITCHER_LIST = [
  {
    constantName: 'THEME_OPTION_LIST',
    constantPath: 'packages/widgets/src/app-frame/model/theme-option.ts',
    switcher: 'themeSwitcher',
  },
  {
    constantName: LOCALE_CONSTANT_NAME,
    constantPath: 'packages/shared/config/src/i18n/locales.ts',
    switcher: 'localeSwitcher',
  },
];
const EMPTY_LENGTH = 0;
const FAILURE_EXIT_CODE = 1;

const findWorkspaceMessagesDirList = (workspaceRoot) =>
  readdirSync(workspaceRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(workspaceRoot, entry.name, 'messages'))
    .filter((candidate) => existsSync(candidate));

const findMessagesDirList = () =>
  WORKSPACE_ROOT_LIST.filter((workspaceRoot) => existsSync(workspaceRoot)).flatMap(
    (workspaceRoot) => findWorkspaceMessagesDirList(workspaceRoot),
  );

const flattenKeyList = (value, prefix) => {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, child]) => {
    if (prefix === '') {
      return flattenKeyList(child, key);
    }

    return flattenKeyList(child, `${prefix}.${key}`);
  });
};

const collectEmptyValueList = (value, keyPath) => {
  if (typeof value !== 'object' || value === null) {
    return [];
  }

  const entryList = Object.entries(value);

  if (entryList.length === EMPTY_LENGTH) {
    const kind = Array.isArray(value) ? 'array' : 'section';

    return [{ kind, label: `${kind} "${keyPath}"` }];
  }

  return entryList.flatMap(([key, child]) => collectEmptyValueList(child, `${keyPath}.${key}`));
};

const formatErrorMessage = (error) => error.message.replaceAll(/\s+/gu, ' ').trim();

const readSwitcher = ({ constantName, constantPath, switcher }) => {
  try {
    const source = readFileSync(new URL(constantPath, REPO_ROOT_URL), 'utf8');
    const valueList = parseConstantValueList({ source, constantName });

    return {
      keyList: valueList.map((value) => ({
        constantName,
        value,
        namespaceKey: `${switcher}.${value}`,
      })),
      problemList: [],
    };
  } catch (error) {
    return { keyList: [], problemList: [`${constantPath}: ${formatErrorMessage(error)}`] };
  }
};

const switcherList = SWITCHER_LIST.map((switcher) => readSwitcher(switcher));
const switcherKeyList = switcherList.flatMap(({ keyList }) => keyList);
const localeCodeList = switcherKeyList
  .filter(({ constantName }) => constantName === LOCALE_CONSTANT_NAME)
  .map(({ value }) => value);
const requiredLocaleList =
  localeCodeList.length === EMPTY_LENGTH ? UNREADABLE_CONSTANT_LOCALE_LIST : localeCodeList;

const parseMessages = (filePath) => {
  const parsed = JSON.parse(readFileSync(filePath, 'utf8'));

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('locale files must contain a top-level JSON object');
  }

  return parsed;
};

const readMessageFile = (path) => {
  if (!existsSync(path)) {
    return { path, isPresent: false, isReadable: false, problemList: [] };
  }

  try {
    const messages = parseMessages(path);

    return {
      path,
      isPresent: true,
      isReadable: true,
      isEmpty: Object.keys(messages).length === EMPTY_LENGTH,
      keySet: new Set(flattenKeyList(messages, '')),
      emptyValueList: Object.entries(messages).flatMap(([key, value]) =>
        collectEmptyValueList(value, key),
      ),
      problemList: [],
    };
  } catch (error) {
    return {
      path,
      isPresent: true,
      isReadable: false,
      problemList: [`${path}: ${formatErrorMessage(error)}`],
    };
  }
};

const listJsonFileNameList = (dirPath) =>
  readdirSync(dirPath).filter((fileName) => fileName.endsWith('.json'));

const compareKeySetList = (referenceFile, localeFile) => {
  const missingKeyList = [...referenceFile.keySet].filter((key) => !localeFile.keySet.has(key));
  const extraKeyList = [...localeFile.keySet].filter((key) => !referenceFile.keySet.has(key));

  return [
    ...missingKeyList.map(
      (key) => `${localeFile.path}: missing key "${key}" (present in ${referenceFile.path})`,
    ),
    ...extraKeyList.map(
      (key) => `${localeFile.path}: extra key "${key}" (absent from ${referenceFile.path})`,
    ),
  ];
};

const checkHasComparableKeys = (file) => file.isReadable && !file.isEmpty;

const checkIsMalformed = (file) => file.isPresent && !file.isReadable;

const formatEmptyFileList = (fileList, reason) =>
  fileList
    .filter((file) => file.isReadable && file.isEmpty)
    .map((file) => `${file.path}: file is empty (${reason})`);

const checkEmptyFileList = (fileList) => {
  if (fileList.some((file) => checkHasComparableKeys(file))) {
    return formatEmptyFileList(fileList, 'another locale has keys in it');
  }

  if (fileList.some((file) => !file.isPresent)) {
    return formatEmptyFileList(fileList, 'another locale has no such file');
  }

  return [];
};

const checkHasEmptyValue = (file, label) =>
  (file.emptyValueList ?? []).some((emptyValue) => emptyValue.label === label);

const checkEmptyValueList = (fileList) => {
  const comparedFileList = fileList.filter((file) => !checkIsMalformed(file));

  return comparedFileList.flatMap((file) =>
    (file.emptyValueList ?? [])
      .filter(({ label }) => !comparedFileList.every((other) => checkHasEmptyValue(other, label)))
      .map(
        ({ kind, label }) =>
          `${file.path}: ${label} is empty (another locale does not have the same empty ${kind})`,
      ),
  );
};

const checkFileGroup = ({ referenceFile, localeFileList }) => {
  const fileList = [referenceFile, ...localeFileList];
  const comparableFileList = checkHasComparableKeys(referenceFile)
    ? localeFileList.filter((file) => checkHasComparableKeys(file))
    : [];

  return [
    ...fileList.flatMap((file) => file.problemList),
    ...checkEmptyFileList(fileList),
    ...checkEmptyValueList(fileList),
    ...comparableFileList.flatMap((file) => compareKeySetList(referenceFile, file)),
  ];
};

const checkSwitcherKeyList = ({ file, keyPrefix }) => {
  if (checkIsMalformed(file)) {
    return [];
  }

  return switcherKeyList
    .filter(({ namespaceKey }) => !file.keySet?.has(`${keyPrefix}${namespaceKey}`))
    .map(
      ({ constantName, value, namespaceKey }) =>
        `${file.path}: ${constantName} value "${value}" has no message key "${SWITCHER_NAMESPACE}.${namespaceKey}"`,
    );
};

const collectLocaleList = (presentLocaleList) => [
  ...new Set([REFERENCE_LOCALE, ...presentLocaleList, ...requiredLocaleList]),
];

const collectLocaleDirList = (messagesDir) =>
  collectLocaleList(
    readdirSync(messagesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name),
  );

const checkLocaleDirFileList = ({ messagesDir, referenceFileNameList, locale }) => {
  const localeDir = join(messagesDir, locale);

  if (!existsSync(localeDir)) {
    return [`${messagesDir}: locale directory ${locale}/ is missing entirely`];
  }

  const localeFileNameList = listJsonFileNameList(localeDir);
  const missingFileNameList = referenceFileNameList.filter(
    (fileName) => !localeFileNameList.includes(fileName),
  );
  const extraFileNameList = localeFileNameList.filter(
    (fileName) => !referenceFileNameList.includes(fileName),
  );

  return [
    ...missingFileNameList.map(
      (fileName) => `${localeDir}: file ${fileName} is missing (present in ${REFERENCE_LOCALE}/)`,
    ),
    ...extraFileNameList.map(
      (fileName) => `${localeDir}: extra file ${fileName} (absent from ${REFERENCE_LOCALE}/)`,
    ),
  ];
};

const checkIsDirectory = (path) => existsSync(path) && statSync(path).isDirectory();

const collectFileNameList = (messagesDir, localeList) => {
  const presentFileNameList = localeList
    .map((locale) => join(messagesDir, locale))
    .filter((localeDir) => checkIsDirectory(localeDir))
    .flatMap((localeDir) => listJsonFileNameList(localeDir));

  return [...new Set([...presentFileNameList, SWITCHER_FILE_NAME])];
};

const checkNamespace = ({ messagesDir, localeList, fileName }) => {
  const fileList = localeList.map((locale) => readMessageFile(join(messagesDir, locale, fileName)));
  const [referenceFile, ...localeFileList] = fileList;
  const groupProblemList = checkFileGroup({ referenceFile, localeFileList });

  if (fileName !== SWITCHER_FILE_NAME) {
    return groupProblemList;
  }

  return [
    ...groupProblemList,
    ...fileList.flatMap((file) => checkSwitcherKeyList({ file, keyPrefix: '' })),
  ];
};

const checkLocaleDirLayout = (messagesDir) => {
  const localeList = collectLocaleDirList(messagesDir);
  const referenceFileNameList = listJsonFileNameList(join(messagesDir, REFERENCE_LOCALE));

  return [
    ...localeList.flatMap((locale) =>
      checkLocaleDirFileList({ messagesDir, referenceFileNameList, locale }),
    ),
    ...collectFileNameList(messagesDir, localeList).flatMap((fileName) =>
      checkNamespace({ messagesDir, localeList, fileName }),
    ),
  ];
};

const collectFlatLocaleList = (messagesDir) =>
  collectLocaleList(
    listJsonFileNameList(messagesDir).map((fileName) => fileName.replace(/\.json$/, '')),
  );

const readLocaleFileGroup = (pathList) => {
  const [referenceFile, ...localeFileList] = pathList.map((path) => readMessageFile(path));

  return { referenceFile, localeFileList };
};

const checkWithoutReference = (messagesDir) => {
  const localeDirList = collectLocaleDirList(messagesDir);
  const flatPathList = collectFlatLocaleList(messagesDir).map((locale) =>
    join(messagesDir, `${locale}.json`),
  );
  const namespacePathListGroup = collectFileNameList(messagesDir, localeDirList).map((fileName) =>
    localeDirList.map((locale) => join(messagesDir, locale, fileName)),
  );

  return [
    `${messagesDir}: reference locale file ${REFERENCE_LOCALE}.json is missing`,
    ...[flatPathList, ...namespacePathListGroup].flatMap((pathList) =>
      checkFileGroup(readLocaleFileGroup(pathList)),
    ),
  ];
};

const checkFlatLayout = (messagesDir) => {
  const referencePath = join(messagesDir, `${REFERENCE_LOCALE}.json`);

  if (!existsSync(referencePath)) {
    return checkWithoutReference(messagesDir);
  }

  const localeList = collectFlatLocaleList(messagesDir);
  const fileList = localeList.map((locale) => readMessageFile(join(messagesDir, `${locale}.json`)));
  const [referenceFile, ...localeFileList] = fileList;

  return [
    ...localeList
      .filter((_locale, index) => !fileList[index].isPresent)
      .map((locale) => `${messagesDir}: locale file ${locale}.json is missing entirely`),
    ...checkFileGroup({ referenceFile, localeFileList }),
    ...fileList.flatMap((file) =>
      checkSwitcherKeyList({ file, keyPrefix: `${SWITCHER_NAMESPACE}.` }),
    ),
  ];
};

const checkMessagesDir = (messagesDir) => {
  if (checkIsDirectory(join(messagesDir, REFERENCE_LOCALE))) {
    return checkLocaleDirLayout(messagesDir);
  }

  return checkFlatLayout(messagesDir);
};

const flattenEntryList = (value, prefix = '') =>
  typeof value === 'object' && value !== null
    ? Object.entries(value).flatMap(([key, child]) =>
        flattenEntryList(child, prefix === '' ? key : `${prefix}.${key}`),
      )
    : [[prefix, value]];

const readTextList = (messagesDir) =>
  readdirSync(messagesDir, { recursive: true, encoding: 'utf8' })
    .filter((filePath) => filePath.endsWith('.json'))
    .flatMap((filePath) => {
      const path = join(messagesDir, filePath);

      try {
        return flattenEntryList(parseMessages(path)).map(([key, text]) => ({
          id: `${filePath}#${key}`,
          path,
          key,
          text,
        }));
      } catch {
        return [];
      }
    });

// Two tools hold their own copy of a file of the shared layers, so a text that both have must be the same.
const checkSharedTextList = (dirList) => {
  const firstById = new Map();

  return dirList
    .flatMap((messagesDir) => readTextList(messagesDir))
    .flatMap((entry) => {
      const first = firstById.get(entry.id);

      if (first === undefined) {
        firstById.set(entry.id, entry);

        return [];
      }

      return first.text === entry.text
        ? []
        : [`${entry.path}: text of "${entry.key}" differs from ${first.path}`];
    });
};

const messagesDirList = findMessagesDirList();
const problemList = [
  ...switcherList.flatMap((switcher) => switcher.problemList),
  ...messagesDirList.flatMap((messagesDir) => checkMessagesDir(messagesDir)),
  ...checkSharedTextList(messagesDirList),
];

if (problemList.length > EMPTY_LENGTH) {
  stderr.write('i18n key parity check failed:\n');

  for (const problem of problemList) {
    stderr.write(`  ${problem}\n`);
  }

  exit(FAILURE_EXIT_CODE);
}

stdout.write(`i18n key parity OK — ${messagesDirList.length} messages dir(s) checked\n`);
