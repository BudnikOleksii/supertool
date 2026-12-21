import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { exit, stderr, stdout } from 'node:process';

const WORKSPACE_ROOT_LIST = ['apps', 'packages'];
const REFERENCE_LOCALE = 'en';
const REQUIRED_LOCALE_LIST = ['en', 'uk'];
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

const readKeySet = (filePath) => {
  const parsed = JSON.parse(readFileSync(filePath, 'utf8'));

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${filePath}: locale files must contain a top-level JSON object`);
  }

  return new Set(flattenKeyList(parsed, ''));
};

const listJsonFileNameList = (dirPath) =>
  readdirSync(dirPath).filter((fileName) => fileName.endsWith('.json'));

const compareKeySetList = (referencePath, localePath) => {
  const problemList = [];
  const referenceKeySet = readKeySet(referencePath);
  const localeKeySet = readKeySet(localePath);
  const missingKeyList = [...referenceKeySet].filter((key) => !localeKeySet.has(key));
  const extraKeyList = [...localeKeySet].filter((key) => !referenceKeySet.has(key));

  for (const key of missingKeyList) {
    problemList.push(`${localePath}: missing key "${key}" (present in ${referencePath})`);
  }

  for (const key of extraKeyList) {
    problemList.push(`${localePath}: extra key "${key}" (absent from ${referencePath})`);
  }

  return problemList;
};

const collectLocaleDirList = (messagesDir) => {
  const presentLocaleList = readdirSync(messagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  return [...new Set([...presentLocaleList, ...REQUIRED_LOCALE_LIST])];
};

const checkLocaleFile = ({ referenceDir, localeDir, fileName }) => {
  const localePath = join(localeDir, fileName);

  if (!existsSync(localePath)) {
    return [`${localeDir}: file ${fileName} is missing (present in ${REFERENCE_LOCALE}/)`];
  }

  return compareKeySetList(join(referenceDir, fileName), localePath);
};

const checkLocaleDir = ({ messagesDir, referenceDir, referenceFileNameList, locale }) => {
  const localeDir = join(messagesDir, locale);

  if (!existsSync(localeDir)) {
    return [`${messagesDir}: locale directory ${locale}/ is missing entirely`];
  }

  const localeFileNameList = listJsonFileNameList(localeDir);
  const fileProblemList = referenceFileNameList.flatMap((fileName) =>
    checkLocaleFile({ referenceDir, localeDir, fileName }),
  );
  const extraFileProblemList = localeFileNameList
    .filter((fileName) => !referenceFileNameList.includes(fileName))
    .map((fileName) => `${localeDir}: extra file ${fileName} (absent from ${REFERENCE_LOCALE}/)`);

  return [...fileProblemList, ...extraFileProblemList];
};

const checkLocaleDirLayout = (messagesDir) => {
  const referenceDir = join(messagesDir, REFERENCE_LOCALE);
  const referenceFileNameList = listJsonFileNameList(referenceDir);
  const localeList = collectLocaleDirList(messagesDir).filter(
    (locale) => locale !== REFERENCE_LOCALE,
  );

  return localeList.flatMap((locale) =>
    checkLocaleDir({ messagesDir, referenceDir, referenceFileNameList, locale }),
  );
};

const collectFlatLocaleList = (messagesDir) => {
  const presentLocaleList = listJsonFileNameList(messagesDir).map((fileName) =>
    fileName.replace(/\.json$/, ''),
  );

  return [...new Set([...presentLocaleList, ...REQUIRED_LOCALE_LIST])];
};

const checkFlatLocale = ({ messagesDir, referencePath, locale }) => {
  const localePath = join(messagesDir, `${locale}.json`);

  if (!existsSync(localePath)) {
    return [`${messagesDir}: locale file ${locale}.json is missing entirely`];
  }

  return compareKeySetList(referencePath, localePath);
};

const checkFlatLayout = (messagesDir) => {
  const referencePath = join(messagesDir, `${REFERENCE_LOCALE}.json`);

  if (!existsSync(referencePath)) {
    return [`${messagesDir}: reference locale file ${REFERENCE_LOCALE}.json is missing`];
  }

  const localeList = collectFlatLocaleList(messagesDir).filter(
    (locale) => locale !== REFERENCE_LOCALE,
  );

  return localeList.flatMap((locale) => checkFlatLocale({ messagesDir, referencePath, locale }));
};

const checkMessagesDir = (messagesDir) => {
  const referenceDir = join(messagesDir, REFERENCE_LOCALE);

  if (existsSync(referenceDir) && statSync(referenceDir).isDirectory()) {
    return checkLocaleDirLayout(messagesDir);
  }

  return checkFlatLayout(messagesDir);
};

const messagesDirList = findMessagesDirList();
const problemList = messagesDirList.flatMap((messagesDir) => checkMessagesDir(messagesDir));

if (problemList.length > EMPTY_LENGTH) {
  stderr.write('i18n key parity check failed:\n');

  for (const problem of problemList) {
    stderr.write(`  ${problem}\n`);
  }

  exit(FAILURE_EXIT_CODE);
}

stdout.write(`i18n key parity OK — ${messagesDirList.length} messages dir(s) checked\n`);
