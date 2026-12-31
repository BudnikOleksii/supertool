import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { argv, exit, stderr, stdin, stdout } from 'node:process';
import { pathToFileURL } from 'node:url';

export const DECISION = { DENY: 'deny', ASK: 'ask', NONE: 'none' };

const DECISION_RANK = { [DECISION.NONE]: 0, [DECISION.ASK]: 1, [DECISION.DENY]: 2 };
const EXIT_BLOCK = 2;
const MAIN_BRANCH = 'main';
const BRANCH_REF_PREFIX = 'refs/heads/';
const PLACEHOLDER = '\u0000';
/*
 * The guard imports no other script of the repository: a broken import would end the hook with
 * an exit code that does not block the command.
 */
const EMPTY_LENGTH = 0;
const SINGLE_COUNT = 1;
const FIRST_INDEX = 0;
const LAST_INDEX = -1;
const NOT_FOUND_INDEX = -1;
const ONE_CHAR = 1;
const TWO_CHARS = 2;
const THREE_CHARS = 3;
const ONE_ARG = 1;
const TWO_ARGS = 2;

const ASSIGNMENT_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*=/;
const HOOKS_PATH_PATTERN = /^core\.hookspath(?:=|$)/i;
const GLOB_PATTERN = /[*?[]/;
const DIGITS_PATTERN = /^\d+$/;
const SCRATCH_DIRECTORY = '.afk/scratch';
const CHECKOUT_BRANCH_OPTION_PATTERN = /^(?:-[qflm]*[bBtd]|--(?:orphan|track|detach)(?:=|$))/;

const SHELL_SET = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh']);
const PLAIN_WRAPPER_SET = new Set([
  'command',
  'builtin',
  'nohup',
  'time',
  'noglob',
  'exec',
  '!',
  '{',
  '(',
  'do',
  'then',
  'else',
  'elif',
  'if',
  'while',
  'until',
]);
const KILL_SET = new Set(['kill', 'pkill', 'killall']);
const DESTINATION_WRITER_SET = new Set(['cp', 'install', 'rsync', 'ln']);
const ANY_ARG_WRITER_SET = new Set(['mv', 'tee', 'truncate', 'dd', 'touch', 'chmod']);
const PROTECTED_FILE_PATTERN = /(?:^|\/)(?:\.claude\/settings[^/]*\.json|\.env[^/]*)$/;
const GIT_GLOBAL_VALUE_OPTION_SET = new Set([
  '-C',
  '-c',
  '--git-dir',
  '--work-tree',
  '--namespace',
  '--config-env',
  '--exec-path',
]);
const COMMIT_VALUE_SHORT_SET = new Set(['m', 'F', 'C', 'c', 't']);
const PUSH_FORCE_LONG_SET = new Set(['--force', '--force-if-includes', '--mirror', '--all']);
const PUSH_VALUE_OPTION_SET = new Set([
  '-o',
  '--push-option',
  '--repo',
  '--receive-pack',
  '--exec',
]);
// Each of these makes git work on another checkout than the one of the current directory.
const GIT_LOCATION_ASSIGNMENT_PATTERN = /^GIT_(?:DIR|WORK_TREE|COMMON_DIR)=/;
const GIT_LOCATION_OPTION_PATTERN = /^--(?:git-dir|work-tree)(?:=|$)/;
// GNU `env` takes every unique start of a long option: `--c` is `--chdir`. `--ch…` of `sudo` is
// `--chdir` or `--chroot`; its `-C` closes file descriptors.
const DIRECTORY_OPTION_PATTERN_MAP = new Map([
  ['env', /^(?:-C|--c)/],
  ['sudo', /^(?:-[DR]|--ch)/],
]);
// `env -S <text>` splits the text into a new command line. `--s…` is short for `--split-string`.
const ENV_SPLIT_OPTION_PATTERN = /^(?:-S|--s)/;
const LONG_OPTION_PREFIX = '--';
// `--unset` gives `--unset`, `--unse`, … `--u`.
const listShortenedOptions = (option) =>
  option.length > LONG_OPTION_PREFIX.length
    ? [option, ...listShortenedOptions(option.slice(FIRST_INDEX, LAST_INDEX))]
    : [];
const ENV_VALUE_OPTION_SET = new Set([
  '-u',
  '-C',
  '-S',
  '-P',
  '-a',
  ...['--chdir', '--unset', '--argv0'].flatMap(listShortenedOptions),
]);
const prepareValueOptionSet = (shortList, longList) =>
  new Set([...shortList, ...longList.flatMap(listShortenedOptions)]);
// GNU and BSD together: `-J`, `-R` and `-S` are options of BSD only.
const XARGS_VALUE_OPTION_SET = prepareValueOptionSet(
  ['-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a', '-J', '-R', '-S'],
  ['--arg-file', '--delimiter', '--max-args', '--max-chars', '--max-procs', '--process-slot-var'],
);
const TIMEOUT_VALUE_OPTION_SET = prepareValueOptionSet(['-s', '-k'], ['--signal', '--kill-after']);
const NICE_VALUE_OPTION_SET = prepareValueOptionSet(['-n'], ['--adjustment']);
const STDBUF_VALUE_OPTION_SET = prepareValueOptionSet(
  ['-i', '-o', '-e'],
  ['--input', '--output', '--error'],
);
const SUDO_VALUE_OPTION_SET = prepareValueOptionSet(
  ['-u', '-g', '-h', '-p', '-C', '-D', '-R', '-T', '-U', '-r', '-t'],
  [
    '--user',
    '--group',
    '--host',
    '--prompt',
    '--close-from',
    '--chdir',
    '--chroot',
    '--command-timeout',
    '--other-user',
    '--role',
    '--type',
  ],
);
// `env -iC /other` and `sudo -nu dev`: flags in front of the option that takes the value. `-i` of
// `xargs` is not here: the rest of its word is its own value, so `-iR` takes no next word.
const prepareGroupedFlagPattern = (flagText) => new RegExp(`^-[${flagText}]+(?=[A-Za-z])`);
const OPTION_WRAPPER_MAP = new Map([
  [
    'env',
    { valueOptionSet: ENV_VALUE_OPTION_SET, groupedFlagPattern: prepareGroupedFlagPattern('0iv') },
  ],
  [
    'sudo',
    {
      valueOptionSet: SUDO_VALUE_OPTION_SET,
      groupedFlagPattern: prepareGroupedFlagPattern('ABbEeHiKklNnPSsVv'),
    },
  ],
  ['stdbuf', { valueOptionSet: STDBUF_VALUE_OPTION_SET }],
  ['nice', { valueOptionSet: NICE_VALUE_OPTION_SET }],
  [
    'timeout',
    {
      valueOptionSet: TIMEOUT_VALUE_OPTION_SET,
      groupedFlagPattern: prepareGroupedFlagPattern('fpv'),
      hasOperand: true,
    },
  ],
  [
    'xargs',
    {
      valueOptionSet: XARGS_VALUE_OPTION_SET,
      groupedFlagPattern: prepareGroupedFlagPattern('0oprtx'),
    },
  ],
]);
const DOCKER_DIRECT_DELETE_SET = new Set(['rm', 'rmi']);
const DOCKER_OBJECT_SET = new Set([
  'container',
  'image',
  'volume',
  'network',
  'builder',
  'buildx',
  'system',
]);
const DOCKER_DELETE_VERB_SET = new Set(['rm', 'remove', 'prune', 'delete']);
const DOCKER_GLOBAL_VALUE_OPTION_SET = new Set([
  '--context',
  '-c',
  '-H',
  '--host',
  '--log-level',
  '-l',
  '--config',
]);
const PNPM_VALUE_OPTION_SET = new Set(['--filter', '-F', '-C', '--dir', '--workspace-root']);
const GH_FIELD_OPTION_SET = new Set(['-f', '-F', '--field', '--raw-field', '--input']);

const GH_REPO_OPTION_SET = new Set(['-R', '--repo']);

const GH_READ_ONLY_MAP = {
  pr: new Set(['view', 'list', 'checks', 'diff', 'status', 'create']),
  issue: new Set(['view', 'list', 'status']),
  run: new Set(['view', 'list', 'watch']),
  label: new Set(['list']),
  repo: new Set(['view']),
  ruleset: new Set(['list', 'view', 'check']),
  workflow: new Set(['list', 'view']),
  release: new Set(['list', 'view']),
  auth: new Set(['status']),
};
const GH_READ_ONLY_TOP_SET = new Set(['search', 'status', 'help', '--version', 'version']);

const SCRIPT_GUARD_LIST = [
  {
    scriptName: 'docker:clean',
    scriptPath: 'scripts/ops/docker-clean.mjs',
    safeFlagList: ['--dry-run', '--project'],
    reason: 'removing Docker resources beyond your own compose project needs the owner',
  },
  {
    scriptName: 'afk:bootstrap-labels',
    scriptPath: 'scripts/afk/bootstrap-labels.mjs',
    safeFlagList: ['--dry-run'],
    reason: 'creating or editing GitHub labels needs the owner',
  },
];

export class ParseError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ParseError';
  }
}

const prepareVerdict = (decision, reason) => ({ decision, reason });

const NO_VERDICT = prepareVerdict(DECISION.NONE, '');

const pickStronger = (left, right) =>
  DECISION_RANK[right.decision] > DECISION_RANK[left.decision] ? right : left;

const findQuoteEnd = ({ text, quote, start, description }) => {
  const end = text.indexOf(quote, start);

  if (end === NOT_FOUND_INDEX) {
    throw new ParseError(`unterminated ${description}`);
  }

  return end;
};

const skipInsideParentheses = (text, position) => {
  if (text[position] === '\\') {
    return position + TWO_CHARS;
  }

  return text[position] === "'"
    ? findQuoteEnd({
        text,
        quote: "'",
        start: position + ONE_CHAR,
        description: 'single quote',
      }) + ONE_CHAR
    : position + ONE_CHAR;
};

const findClosingParenthesis = (text, start) => {
  let openCount = 1;
  let position = start;

  while (position < text.length) {
    if (text[position] === '(') {
      openCount += ONE_CHAR;
    } else if (text[position] === ')') {
      openCount -= ONE_CHAR;
    }

    if (openCount === EMPTY_LENGTH) {
      return position;
    }

    position = skipInsideParentheses(text, position);
  }

  throw new ParseError('unterminated (');
};

const findLineEnd = (text, start) => {
  const lineEnd = text.indexOf('\n', start);

  return lineEnd === NOT_FOUND_INDEX ? text.length : lineEnd;
};

const createLexer = (text) => ({
  text,
  index: 0,
  segmentList: [],
  wordList: [],
  redirectTargetList: [],
  buffer: '',
  isWordStarted: false,
  isDynamic: false,
  isRedirectTarget: false,
  pendingHeredocList: [],
});

const parseNested = (lexer, innerText) => {
  for (const segment of parseScript(innerText)) {
    lexer.segmentList.push({ ...segment, isNested: true });
  }
};

// Reads `$(…)`, `<(…)` and `>(…)`: the index is on the first of the two opening characters.
const readNestedScript = (lexer) => {
  const { text, index } = lexer;
  const end = findClosingParenthesis(text, index + TWO_CHARS);

  parseNested(lexer, text.slice(index + TWO_CHARS, end));
  lexer.index = end + ONE_CHAR;
};

const readSubstitution = (lexer) => {
  const { text, index } = lexer;

  if (text[index + TWO_CHARS] !== '(') {
    readNestedScript(lexer);

    return;
  }

  const end = findClosingParenthesis(text, index + THREE_CHARS);

  lexer.index = end + (text[end + ONE_CHAR] === ')' ? TWO_CHARS : ONE_CHAR);
};

const readBacktick = (lexer) => {
  const { text, index } = lexer;
  let end = index + ONE_CHAR;

  while (end < text.length && text[end] !== '`') {
    end += text[end] === '\\' ? TWO_CHARS : ONE_CHAR;
  }

  if (end >= text.length) {
    throw new ParseError('unterminated backtick');
  }

  parseNested(lexer, text.slice(index + ONE_CHAR, end).replaceAll('\\`', '`'));
  lexer.index = end + ONE_CHAR;
};

const readDynamicPart = (lexer, readPart) => {
  lexer.isWordStarted = true;
  lexer.isDynamic = true;
  lexer.buffer += PLACEHOLDER;
  readPart(lexer);
};

const readPlainChar = (lexer) => {
  const char = lexer.text[lexer.index];

  lexer.isWordStarted = true;
  lexer.isDynamic ||= char === '$';
  lexer.buffer += char;
  lexer.index += ONE_CHAR;
};

const endWord = (lexer) => {
  if (!lexer.isWordStarted) {
    return;
  }

  const word = { value: lexer.buffer, isDynamic: lexer.isDynamic };

  if (lexer.isRedirectTarget) {
    lexer.redirectTargetList.push(word);
    lexer.isRedirectTarget = false;
  } else {
    lexer.wordList.push(word);
  }

  lexer.buffer = '';
  lexer.isWordStarted = false;
  lexer.isDynamic = false;
};

const endSegment = (lexer) => {
  endWord(lexer);

  const { wordList, redirectTargetList } = lexer;

  if (wordList.length > EMPTY_LENGTH || redirectTargetList.length > EMPTY_LENGTH) {
    lexer.segmentList.push({ wordList, redirectTargetList, isNested: false });
  }

  lexer.wordList = [];
  lexer.redirectTargetList = [];
};

const readLine = (lexer) => {
  const { text, index } = lexer;
  const lineEnd = findLineEnd(text, index);

  lexer.index = Math.min(lineEnd + ONE_CHAR, text.length);

  return text.slice(index, lineEnd);
};

const skipHeredocBody = (lexer, { delimiter, isTabStripped }) => {
  while (lexer.index < lexer.text.length) {
    const line = readLine(lexer);

    if ((isTabStripped ? line.replace(/^\t+/, '') : line) === delimiter) {
      return;
    }
  }

  throw new ParseError(`unterminated heredoc ${delimiter}`);
};

const skipHeredocBodies = (lexer) => {
  for (const heredoc of lexer.pendingHeredocList) {
    skipHeredocBody(lexer, heredoc);
  }

  lexer.pendingHeredocList = [];
};

const readQuotedDelimiterPart = (lexer) => {
  const { text, index } = lexer;
  const start = index + ONE_CHAR;
  const end = findQuoteEnd({
    text,
    quote: text[index],
    start,
    description: 'heredoc delimiter quote',
  });

  lexer.index = end + ONE_CHAR;

  return text.slice(start, end);
};

const readDelimiterPart = (lexer) => {
  const { text, index } = lexer;
  const char = text[index];

  if (char === "'" || char === '"') {
    return readQuotedDelimiterPart(lexer);
  }

  if (char === '\\') {
    lexer.index += TWO_CHARS;

    return text[index + ONE_CHAR] ?? '';
  }

  lexer.index += ONE_CHAR;

  return char;
};

const readHeredocDelimiter = (lexer) => {
  const { text } = lexer;
  let delimiter = '';

  while (text[lexer.index] === ' ' || text[lexer.index] === '\t') {
    lexer.index += ONE_CHAR;
  }

  while (lexer.index < text.length && !/[\s;&|<>()]/.test(text[lexer.index])) {
    delimiter += readDelimiterPart(lexer);
  }

  if (delimiter === '') {
    throw new ParseError('heredoc without a delimiter');
  }

  return delimiter;
};

const readQuotedEscape = (lexer) => {
  const next = lexer.text[lexer.index + ONE_CHAR];

  lexer.buffer += '$`"\\\n'.includes(next) ? next : `\\${next ?? ''}`;
  lexer.index += TWO_CHARS;
};

const readDollar = (lexer) => {
  if (lexer.text[lexer.index + ONE_CHAR] === '(') {
    readDynamicPart(lexer, readSubstitution);
  } else {
    readPlainChar(lexer);
  }
};

const readBacktickPart = (lexer) => readDynamicPart(lexer, readBacktick);

const QUOTED_READER_BY_CHAR = new Map([
  ['\\', readQuotedEscape],
  ['$', readDollar],
  ['`', readBacktickPart],
]);

const readDoubleQuoted = (lexer) => {
  const { text } = lexer;

  lexer.isWordStarted = true;
  lexer.index += ONE_CHAR;

  while (lexer.index < text.length && text[lexer.index] !== '"') {
    const readPart = QUOTED_READER_BY_CHAR.get(text[lexer.index]) ?? readPlainChar;

    readPart(lexer);
  }

  if (lexer.index >= text.length) {
    throw new ParseError('unterminated double quote');
  }

  lexer.index += ONE_CHAR;
};

// A digit right before the `>` is a file descriptor, not a word.
const endWordBeforeRedirect = (lexer) => {
  if (DIGITS_PATTERN.test(lexer.buffer) && !lexer.isDynamic) {
    lexer.buffer = '';
    lexer.isWordStarted = false;
  } else {
    endWord(lexer);
  }
};

// Skips the `&1` or `&-` of a redirect; `false` when the target is a file.
const skipDescriptorTarget = (lexer) => {
  const { text } = lexer;

  if (text[lexer.index] !== '&') {
    return false;
  }

  lexer.index += ONE_CHAR;

  const start = lexer.index;

  while (/[\d-]/.test(text[lexer.index] ?? '')) {
    lexer.index += ONE_CHAR;
  }

  return lexer.index > start;
};

const readRedirect = (lexer) => {
  const { text } = lexer;

  endWordBeforeRedirect(lexer);
  lexer.index += ONE_CHAR;

  if (text[lexer.index] === '>' || text[lexer.index] === '|') {
    lexer.index += ONE_CHAR;
  }

  if (!skipDescriptorTarget(lexer)) {
    lexer.isRedirectTarget = true;
  }
};

const readBlank = (lexer) => {
  endWord(lexer);
  lexer.index += ONE_CHAR;
};

const readSeparator = (lexer) => {
  endSegment(lexer);
  lexer.index += ONE_CHAR;
};

const readLineBreak = (lexer) => {
  readSeparator(lexer);
  skipHeredocBodies(lexer);
};

const readHash = (lexer) => {
  if (lexer.isWordStarted) {
    readPlainChar(lexer);
  } else {
    lexer.index = findLineEnd(lexer.text, lexer.index);
  }
};

const readEscape = (lexer) => {
  const next = lexer.text[lexer.index + ONE_CHAR];

  if (next !== '\n') {
    lexer.buffer += next ?? '';
    lexer.isWordStarted = true;
  }

  lexer.index += TWO_CHARS;
};

const readSingleQuoted = (lexer) => {
  const { text } = lexer;
  const start = lexer.index + ONE_CHAR;
  const end = findQuoteEnd({ text, quote: "'", start, description: 'single quote' });

  lexer.buffer += text.slice(start, end);
  lexer.isWordStarted = true;
  lexer.index = end + ONE_CHAR;
};

const readHeredocStart = (lexer) => {
  const isTabStripped = lexer.text[lexer.index + TWO_CHARS] === '-';

  lexer.index += isTabStripped ? THREE_CHARS : TWO_CHARS;
  lexer.pendingHeredocList.push({ delimiter: readHeredocDelimiter(lexer), isTabStripped });
};

const readRedirectTarget = (lexer, operatorLength) => {
  lexer.index += operatorLength;
  lexer.isRedirectTarget = true;
};

const readInput = (lexer) => {
  const { text, index } = lexer;

  endWord(lexer);

  if (text.startsWith('<<<', index)) {
    readRedirectTarget(lexer, THREE_CHARS);
  } else if (text.startsWith('<<', index)) {
    readHeredocStart(lexer);
  } else if (text.startsWith('<(', index)) {
    readNestedScript(lexer);
  } else {
    readRedirectTarget(lexer, ONE_CHAR);
  }
};

const readOutput = (lexer) => {
  if (lexer.text[lexer.index + ONE_CHAR] === '(') {
    endWord(lexer);
    readNestedScript(lexer);
  } else {
    readRedirect(lexer);
  }
};

const readAmpersand = (lexer) => {
  const { text, index } = lexer;

  if (text[index + ONE_CHAR] === '>') {
    endWord(lexer);
    readRedirectTarget(lexer, text[index + TWO_CHARS] === '>' ? THREE_CHARS : TWO_CHARS);
  } else {
    readSeparator(lexer);
  }
};

const READER_BY_CHAR = new Map([
  [' ', readBlank],
  ['\t', readBlank],
  ['\n', readLineBreak],
  ['#', readHash],
  ['\\', readEscape],
  ["'", readSingleQuoted],
  ['"', readDoubleQuoted],
  ['$', readDollar],
  ['`', readBacktickPart],
  ['<', readInput],
  ['>', readOutput],
  ['&', readAmpersand],
  [';', readSeparator],
  ['|', readSeparator],
  ['(', readSeparator],
  [')', readSeparator],
]);

export const parseScript = (text) => {
  const lexer = createLexer(text);

  while (lexer.index < text.length) {
    const readPart = READER_BY_CHAR.get(text[lexer.index]) ?? readPlainChar;

    readPart(lexer);
  }

  endSegment(lexer);

  if (lexer.pendingHeredocList.length > EMPTY_LENGTH) {
    throw new ParseError('heredoc without a body');
  }

  return lexer.segmentList;
};

const checkIsAssignment = (value) => ASSIGNMENT_PATTERN.test(value);

const checkIsHuskyOff = (value) => /^HUSKY=(?:0|false)$/.test(value);

// Returns the names of the skipped options.
const skipOptions = (remainingList, { valueOptionSet, groupedFlagPattern }) => {
  const optionList = [];

  while (remainingList.at(FIRST_INDEX)?.value.startsWith('-')) {
    const word = remainingList.shift().value;
    const option = groupedFlagPattern === undefined ? word : word.replace(groupedFlagPattern, '-');

    optionList.push(option);

    if (valueOptionSet.has(option)) {
      remainingList.shift();
    }
  }

  return optionList;
};

// Returns the skipped assignments.
const skipAssignments = (remainingList) => {
  const commandIndex = remainingList.findIndex((word) => !checkIsAssignment(word.value));
  const assignmentList = remainingList.splice(
    FIRST_INDEX,
    commandIndex === NOT_FOUND_INDEX ? remainingList.length : commandIndex,
  );

  return listValue(assignmentList);
};

const skipWrapperOptions = (remainingList, optionWrapper) => {
  const optionList = skipOptions(remainingList, optionWrapper);

  if (optionWrapper.hasOperand) {
    remainingList.shift();
  }

  return optionList;
};

// Returns the options of the wrapper (`env`, `sudo`), or `null` when the first word is none.
const skipWrapper = (remainingList) => {
  const program = basename(remainingList.at(FIRST_INDEX)?.value ?? '');
  const optionWrapper = OPTION_WRAPPER_MAP.get(program);

  if (optionWrapper === undefined && !PLAIN_WRAPPER_SET.has(program)) {
    return null;
  }

  remainingList.shift();

  const optionList =
    optionWrapper === undefined ? [] : skipWrapperOptions(remainingList, optionWrapper);

  return { program, optionList };
};

const checkChangesDirectory = ({ program, optionList }) =>
  optionList.some((option) => DIRECTORY_OPTION_PATTERN_MAP.get(program)?.test(option));

const checkSplitsString = ({ program, optionList }) =>
  program === 'env' && optionList.some((option) => ENV_SPLIT_OPTION_PATTERN.test(option));

const getPrefixVerdict = ({ assignmentList, wrapperList }) => {
  if (assignmentList.some(checkIsHuskyOff)) {
    return prepareVerdict(DECISION.DENY, 'HUSKY=0 switches the git hooks off');
  }

  return wrapperList.some(checkSplitsString)
    ? prepareVerdict(DECISION.DENY, 'env -S makes a new command line that cannot be checked')
    : NO_VERDICT;
};

const stripPrefix = (wordList) => {
  const remainingList = [...wordList];
  const assignmentList = [];
  const wrapperList = [];
  let isChanged = true;

  while (isChanged) {
    assignmentList.push(...skipAssignments(remainingList));

    const wrapper = skipWrapper(remainingList);

    isChanged = wrapper !== null;
    wrapperList.push(...(isChanged ? [wrapper] : []));
  }

  return {
    wordList: remainingList,
    isElsewhere: wrapperList.some(checkChangesDirectory),
    hasGitLocation: assignmentList.some((value) => GIT_LOCATION_ASSIGNMENT_PATTERN.test(value)),
    verdict: getPrefixVerdict({ assignmentList, wrapperList }),
  };
};

const listValue = (wordList) => wordList.map((word) => word.value);

const checkHasShortFlag = (value, flag) =>
  /^-[A-Za-z]+$/.test(value) && !value.startsWith('--') && value.slice(ONE_CHAR).includes(flag);

const normalizeBranchName = (refName) =>
  refName.startsWith(BRANCH_REF_PREFIX) ? refName.slice(BRANCH_REF_PREFIX.length) : refName;

const splitGitOptions = (argList) => {
  const optionList = [];
  let position = 0;

  while (position < argList.length && argList[position].value.startsWith('-')) {
    const { value: option } = argList[position];
    const hasSeparateValue = GIT_GLOBAL_VALUE_OPTION_SET.has(option);

    optionList.push({ option, value: hasSeparateValue ? argList[position + ONE_ARG] : undefined });
    position += hasSeparateValue ? TWO_ARGS : ONE_ARG;
  }

  return { optionList, position };
};

const checkOverridesHooksPath = ({ option, value }) => {
  const [optionName, inlineValue] = option.split(/=(?<inlineValue>.*)/s);

  return (
    (option === '-c' && value !== undefined && HOOKS_PATH_PATTERN.test(value.value)) ||
    (optionName === '--config-env' && HOOKS_PATH_PATTERN.test(inlineValue ?? value?.value ?? ''))
  );
};

// `gitCwd` is `null` when the guard cannot tell which checkout git works on.
const parseGitInvocation = ({ argList, cwd, context }) => {
  const { optionList, position } = splitGitOptions(argList);
  const isLocated =
    !context.hasGitLocation &&
    !optionList.some(({ option }) => GIT_LOCATION_OPTION_PATTERN.test(option));
  const gitCwd = optionList
    .filter(({ option, value }) => option === '-C' && value !== undefined)
    .reduce(
      (currentCwd, { value }) =>
        value.isDynamic || currentCwd === null ? null : resolve(currentCwd, value.value),
      isLocated ? cwd : null,
    );

  return {
    gitCwd,
    subcommand: argList[position]?.value,
    subArgList: argList.slice(position + ONE_ARG),
    verdict: optionList.some(checkOverridesHooksPath)
      ? prepareVerdict(DECISION.DENY, 'overriding core.hooksPath switches the git hooks off')
      : NO_VERDICT,
  };
};

const readCommitFlags = (value) => {
  for (const flag of value.slice(ONE_CHAR)) {
    if (flag === 'n') {
      return { isNoVerify: true, hasSeparateValue: false };
    }

    if (COMMIT_VALUE_SHORT_SET.has(flag)) {
      return { isNoVerify: false, hasSeparateValue: value.endsWith(flag) };
    }
  }

  return { isNoVerify: false, hasSeparateValue: false };
};

const evaluateCommit = ({ valueList }) => {
  let position = 0;

  while (position < valueList.length && valueList[position] !== '--') {
    const value = valueList[position];
    const isShortFlagGroup = value.startsWith('-') && !value.startsWith('--');
    const { isNoVerify, hasSeparateValue } = readCommitFlags(isShortFlagGroup ? value : '');

    if (isNoVerify) {
      return prepareVerdict(DECISION.DENY, 'git commit -n skips the git hooks (--no-verify)');
    }

    position += hasSeparateValue ? TWO_ARGS : ONE_ARG;
  }

  return NO_VERDICT;
};

const checkIsForcePushOption = (value) =>
  value.startsWith('--force-with-lease') ||
  PUSH_FORCE_LONG_SET.has(value) ||
  checkHasShortFlag(value, 'f');

const readPushArguments = (valueList) => {
  const positionalList = [];
  let position = 0;

  while (position < valueList.length && valueList[position] !== '--') {
    const value = valueList[position];

    if (checkIsForcePushOption(value)) {
      return { isForced: true, positionalList };
    }

    if (!value.startsWith('-')) {
      positionalList.push(value);
    }

    position += PUSH_VALUE_OPTION_SET.has(value) ? TWO_ARGS : ONE_ARG;
  }

  return {
    isForced: false,
    positionalList: [...positionalList, ...valueList.slice(position + ONE_ARG)],
  };
};

const listPushTargetList = (refspecList, currentBranch) =>
  refspecList.length === EMPTY_LENGTH
    ? [currentBranch]
    : refspecList.map((refspec) => {
        const target = refspec.includes(':')
          ? refspec.slice(refspec.lastIndexOf(':') + ONE_CHAR)
          : refspec;

        return target === 'HEAD' ? currentBranch : normalizeBranchName(target);
      });

const evaluatePush = ({ valueList, gitCwd, context }) => {
  const { isForced, positionalList } = readPushArguments(valueList);
  const refspecList = positionalList.slice(ONE_ARG);

  if (isForced) {
    return prepareVerdict(DECISION.DENY, 'force-push is never allowed');
  }

  if (refspecList.some((refspec) => refspec.startsWith('+'))) {
    return prepareVerdict(DECISION.DENY, 'a +refspec is a force-push');
  }

  const currentBranch = gitCwd === null ? null : context.getCurrentBranch(gitCwd);

  if (listPushTargetList(refspecList, currentBranch).includes(MAIN_BRANCH)) {
    return prepareVerdict(DECISION.DENY, 'pushing to main is never allowed; open a PR');
  }

  return refspecList.length === EMPTY_LENGTH && gitCwd === null
    ? prepareVerdict(DECISION.DENY, 'cannot tell which branch a bare git push targets')
    : NO_VERDICT;
};

const listPathWordList = (subArgList) => {
  const optionEnd = subArgList.findIndex((word) => word.value === '--');

  return subArgList.filter(
    (word, index) =>
      word.value !== '--' &&
      ((optionEnd !== NOT_FOUND_INDEX && index > optionEnd) || !word.value.startsWith('-')),
  );
};

const checkIsLiteralPath = ({ value, isDynamic }) =>
  !isDynamic && !value.startsWith('~') && !value.split('/').includes('..');

// A path that is gone has no real path, so its parent has to show that no link leads elsewhere.
const checkIsUnlinked = ({ target, expectedPath, getRealPath }) => {
  const realTarget = getRealPath(target);

  return realTarget === null
    ? [null, dirname(expectedPath)].includes(getRealPath(dirname(target)))
    : realTarget === expectedPath;
};

const checkIsRegisteredWorktree = ({ target, toplevel, gitCwd, context }) => {
  const { getRealPath, listWorktreePaths } = context;
  const realToplevel = getRealPath(toplevel);

  if (realToplevel === null) {
    return false;
  }

  const expectedPath = resolve(realToplevel, relative(toplevel, target));

  return (
    checkIsUnlinked({ target, expectedPath, getRealPath }) &&
    (listWorktreePaths(gitCwd) ?? []).some((path) => (getRealPath(path) ?? path) === expectedPath)
  );
};

/*
 * T-93: a reviewer's scratch worktree (`.afk/scratch/<name>` of the current checkout) is
 * throw-away by definition, so `git worktree remove --force` may drop it. It must be the only
 * command of the call, one literal direct child of that directory, with no `..` and no symlink
 * on the way, and itself a registered worktree: git matches an unregistered argument against
 * the last path components of the other worktrees, which could pick a live one.
 */
const checkIsScratchWorktree = ({ pathList, gitCwd, context }) => {
  const [pathWord] = pathList;

  if (
    !context.isSoleSegment ||
    pathList.length !== SINGLE_COUNT ||
    gitCwd === null ||
    !checkIsLiteralPath(pathWord)
  ) {
    return false;
  }

  const toplevel = context.getToplevel(gitCwd);

  if (toplevel === null) {
    return false;
  }

  const target = resolve(gitCwd, pathWord.value);

  return (
    dirname(target) === resolve(toplevel, SCRATCH_DIRECTORY) &&
    checkIsRegisteredWorktree({ target, toplevel, gitCwd, context })
  );
};

const checkIsForceOption = (value) => value === '--force' || checkHasShortFlag(value, 'f');

const evaluateGitConfig = ({ valueList }) =>
  valueList.some((value) => HOOKS_PATH_PATTERN.test(value)) && !valueList.includes('--get')
    ? prepareVerdict(DECISION.DENY, 'changing core.hooksPath switches the git hooks off')
    : NO_VERDICT;

const checkHasCheckoutPathOption = (valueList) =>
  valueList.includes('--') ||
  valueList.includes('.') ||
  valueList.some(
    (value) =>
      checkIsForceOption(value) || value === '-p' || value.startsWith('--pathspec-from-file'),
  );

/*
 * Without `--` git takes `<ref> <path>` and a single word that is a tracked path as paths too.
 * An option that creates, tracks or detaches a branch leaves no room for a path.
 */
const checkIsPathCheckout = ({ subArgList, valueList, gitCwd, context }) => {
  if (valueList.some((value) => CHECKOUT_BRANCH_OPTION_PATTERN.test(value))) {
    return false;
  }

  const [target, ...restList] = valueList.filter((value) => !value.startsWith('-'));

  return (
    restList.length > EMPTY_LENGTH ||
    (target !== undefined &&
      gitCwd !== null &&
      !subArgList.some(({ isDynamic }) => isDynamic) &&
      context.checkIsTrackedPath(gitCwd, target))
  );
};

const evaluateCheckout = ({ subArgList, valueList, gitCwd, context }) => {
  const isDestructive =
    checkHasCheckoutPathOption(valueList) ||
    checkIsPathCheckout({ subArgList, valueList, gitCwd, context });

  return isDestructive
    ? prepareVerdict(DECISION.ASK, 'git checkout of paths overwrites uncommitted work')
    : NO_VERDICT;
};

const evaluateRestore = ({ valueList }) => {
  const isStagedOnly =
    valueList.some((value) => value === '--staged' || value === '-S') &&
    !valueList.some((value) => value === '--worktree' || value === '-W');

  return isStagedOnly
    ? NO_VERDICT
    : prepareVerdict(DECISION.ASK, 'git restore overwrites uncommitted work');
};

const evaluateReset = ({ valueList }) =>
  valueList.includes('--hard')
    ? prepareVerdict(DECISION.ASK, 'git reset --hard discards uncommitted work')
    : NO_VERDICT;

const evaluateClean = ({ context }) =>
  context.isDryRunCleanCall
    ? NO_VERDICT
    : prepareVerdict(
        DECISION.ASK,
        'git clean deletes untracked files (to list them, run a plain git clean -n as the whole call)',
      );

const evaluateStash = ({ valueList: [action] }) =>
  ['list', 'show'].includes(action)
    ? NO_VERDICT
    : prepareVerdict(DECISION.ASK, 'the stash stack is shared by every worktree');

const evaluateWorktree = ({ valueList, subArgList, gitCwd, context }) => {
  const [action] = valueList;
  const isForceRemove = action === 'remove' && valueList.some(checkIsForceOption);
  const pathList = listPathWordList(subArgList.slice(ONE_ARG));

  return isForceRemove && !checkIsScratchWorktree({ pathList, gitCwd, context })
    ? prepareVerdict(DECISION.ASK, 'git worktree remove --force discards uncommitted work')
    : NO_VERDICT;
};

const evaluateBranch = ({ valueList }) => {
  const isDelete =
    valueList.includes('--delete') || valueList.some((value) => checkHasShortFlag(value, 'd'));
  const isForceDelete =
    valueList.some((value) => checkHasShortFlag(value, 'D')) ||
    (isDelete && valueList.some(checkIsForceOption));

  return isForceDelete
    ? prepareVerdict(DECISION.ASK, 'git branch -D deletes unmerged work')
    : NO_VERDICT;
};

const GIT_EVALUATOR_MAP = new Map([
  ['commit', evaluateCommit],
  ['push', evaluatePush],
  ['config', evaluateGitConfig],
  ['checkout', evaluateCheckout],
  ['restore', evaluateRestore],
  ['reset', evaluateReset],
  ['clean', evaluateClean],
  ['stash', evaluateStash],
  ['worktree', evaluateWorktree],
  ['branch', evaluateBranch],
]);

const evaluateGit = ({ argList, cwd, context }) => {
  const { gitCwd, subcommand, subArgList, verdict } = parseGitInvocation({
    argList,
    cwd,
    context,
  });
  const valueList = listValue(subArgList);

  if (verdict.decision !== DECISION.NONE) {
    return verdict;
  }

  if (valueList.includes('--no-verify')) {
    return prepareVerdict(DECISION.DENY, '--no-verify skips the git hooks');
  }

  const evaluate = GIT_EVALUATOR_MAP.get(subcommand);

  return evaluate === undefined ? NO_VERDICT : evaluate({ valueList, subArgList, gitCwd, context });
};

const readInlineGhMethod = (value) => {
  if (value.startsWith('--method=')) {
    return value.slice('--method='.length);
  }

  return value.startsWith('-X') && value.length > '-X'.length
    ? value.slice('-X'.length)
    : undefined;
};

const checkIsGhFieldOption = (value) =>
  GH_FIELD_OPTION_SET.has(value) ||
  [...GH_FIELD_OPTION_SET].some((option) => value.startsWith(`${option}=`)) ||
  /^-[fF].+/.test(value);

const getGhApiMethod = (valueList) => {
  let method = null;
  let hasField = false;
  let position = 0;

  while (position < valueList.length) {
    const value = valueList[position];
    const hasSeparateValue = value === '-X' || value === '--method';

    method = hasSeparateValue
      ? valueList[position + ONE_ARG]
      : (readInlineGhMethod(value) ?? method);
    hasField ||= checkIsGhFieldOption(value);
    position += hasSeparateValue ? TWO_ARGS : ONE_ARG;
  }

  return (method ?? (hasField ? 'POST' : 'GET')).toUpperCase();
};

const evaluateGh = ({ argList }) => {
  const valueList = listValue(argList).filter(
    (value, position, list) =>
      !GH_REPO_OPTION_SET.has(value) && !GH_REPO_OPTION_SET.has(list[position - ONE_ARG]),
  );
  const [top, sub] = valueList;

  if (top === undefined || GH_READ_ONLY_TOP_SET.has(top)) {
    return NO_VERDICT;
  }

  if (top === 'api') {
    return getGhApiMethod(valueList.slice(ONE_ARG)) === 'GET'
      ? NO_VERDICT
      : prepareVerdict(DECISION.ASK, 'a non-GET gh api call writes to GitHub');
  }

  const name = `gh ${top} ${sub ?? ''}`.trim();

  return GH_READ_ONLY_MAP[top]?.has(sub)
    ? NO_VERDICT
    : prepareVerdict(DECISION.ASK, `${name} writes to GitHub or is not on the read-only list`);
};

const findCommandPosition = (valueList, valueOptionSet) => {
  let position = 0;

  while (valueList[position]?.startsWith('-')) {
    position += valueOptionSet.has(valueList[position]) ? TWO_ARGS : ONE_ARG;
  }

  return position;
};

const evaluateDocker = ({ argList }) => {
  const valueList = listValue(argList);
  const position = findCommandPosition(valueList, DOCKER_GLOBAL_VALUE_OPTION_SET);
  const sub = valueList[position];
  const verb = valueList[position + ONE_ARG];

  if (
    DOCKER_DIRECT_DELETE_SET.has(sub) ||
    (DOCKER_OBJECT_SET.has(sub) && DOCKER_DELETE_VERB_SET.has(verb))
  ) {
    return prepareVerdict(
      DECISION.ASK,
      'removing Docker resources needs the owner (agents clean up with compose -p <card> down)',
    );
  }

  return NO_VERDICT;
};

const evaluateScriptGuard = (scriptKey, valueList) => {
  const guard = SCRIPT_GUARD_LIST.find(
    ({ scriptName, scriptPath }) => scriptKey === scriptName || scriptKey.endsWith(scriptPath),
  );

  if (!guard) {
    return NO_VERDICT;
  }

  const isSafe = valueList.some((value) =>
    guard.safeFlagList.some((flag) => value === flag || value.startsWith(`${flag}=`)),
  );

  return isSafe ? NO_VERDICT : prepareVerdict(DECISION.ASK, guard.reason);
};

const evaluatePnpm = ({ argList }) => {
  const valueList = listValue(argList);
  const firstPosition = findCommandPosition(valueList, PNPM_VALUE_OPTION_SET);
  const position = valueList[firstPosition] === 'run' ? firstPosition + ONE_ARG : firstPosition;
  const command = valueList[position];

  if ((command === 'install' || command === 'i') && valueList.includes('--fix-lockfile')) {
    return prepareVerdict(
      DECISION.DENY,
      'pnpm install --fix-lockfile silently re-resolves transitive dependencies',
    );
  }

  return command === undefined
    ? NO_VERDICT
    : evaluateScriptGuard(command, valueList.slice(position + ONE_ARG));
};

const expandHome = (path, home) => {
  if (path === '~') {
    return home;
  }

  return path.startsWith('~/') ? `${home}${path.slice(ONE_CHAR)}` : path;
};

const checkIsInside = (path, root) => path.startsWith(`${root}${sep}`);

const checkIsOption = ({ value }) => value.startsWith('-') && value !== '-';

const checkIsRecursiveOption = ({ value }) =>
  value.startsWith('--') ? value === '--recursive' : /[rR]/.test(value);

const readRmArguments = (argList) => {
  const separatorIndex = argList.findIndex((word) => word.value === '--');
  const optionEnd = separatorIndex === NOT_FOUND_INDEX ? argList.length : separatorIndex;
  const leadingList = argList.slice(FIRST_INDEX, optionEnd);

  return {
    isRecursive: leadingList.some((word) => checkIsOption(word) && checkIsRecursiveOption(word)),
    targetList: [
      ...leadingList.filter((word) => !checkIsOption(word)),
      ...argList.slice(optionEnd + ONE_ARG),
    ],
  };
};

const checkIsRemovablePath = ({ path, cwd, toplevel }) => {
  const globIndex = path.search(GLOB_PATTERN);

  if (globIndex === NOT_FOUND_INDEX) {
    return checkIsInside(resolve(cwd, path === '' ? '.' : path), toplevel);
  }

  const fixedPart = path.slice(FIRST_INDEX, path.lastIndexOf('/', globIndex) + ONE_CHAR);
  const absolutePath = resolve(cwd, fixedPart === '' ? '.' : fixedPart);

  return absolutePath === toplevel || checkIsInside(absolutePath, toplevel);
};

const evaluateRmTarget = ({ word, cwd, toplevel, home }) => {
  if (word.isDynamic) {
    return prepareVerdict(
      DECISION.DENY,
      'rm -r with a variable or substitution in the path cannot be checked',
    );
  }

  return checkIsRemovablePath({ path: expandHome(word.value, home), cwd, toplevel })
    ? NO_VERDICT
    : prepareVerdict(
        DECISION.DENY,
        `rm -r outside the current checkout (${toplevel}) is never allowed: ${word.value}`,
      );
};

const evaluateRm = ({ argList, cwd, context }) => {
  const { isRecursive, targetList } = readRmArguments(argList);

  if (!isRecursive) {
    return NO_VERDICT;
  }

  const toplevel = cwd === null ? null : context.getToplevel(cwd);

  if (toplevel === null) {
    return prepareVerdict(
      DECISION.DENY,
      'rm -r is allowed only inside a git checkout whose location is known',
    );
  }

  return (
    targetList
      .map((word) => evaluateRmTarget({ word, cwd, toplevel, home: context.home }))
      .find(({ decision }) => decision === DECISION.DENY) ?? NO_VERDICT
  );
};

const getNextCwd = ({ argList, cwd, home }) => {
  if (argList.some((word) => word.value === '-')) {
    return null;
  }

  const target = argList.find((word) => !word.value.startsWith('-'));

  if (target === undefined) {
    return home;
  }

  if (target.isDynamic || cwd === null) {
    return null;
  }

  const expandedPath = expandHome(target.value, home);

  return isAbsolute(expandedPath) ? resolve(expandedPath) : resolve(cwd, expandedPath);
};

const checkIsProtectedFile = (value) => PROTECTED_FILE_PATTERN.test(value.replace(/^of=/, ''));

const evaluateProtectedWrite = ({ program, argList, redirectTargetList }) => {
  const isSedInPlace =
    program === 'sed' &&
    argList.some((word) => /^-[A-Za-z]*i/.test(word.value) || word.value.startsWith('--in-place'));
  const positionalList = argList.filter((word) => !word.value.startsWith('-'));
  const writtenList = [
    ...redirectTargetList,
    ...(ANY_ARG_WRITER_SET.has(program) || isSedInPlace ? argList : []),
    ...(DESTINATION_WRITER_SET.has(program) ? positionalList.slice(LAST_INDEX) : []),
  ];

  return writtenList.some((word) => checkIsProtectedFile(word.value))
    ? prepareVerdict(DECISION.DENY, 'agents never write .claude/settings*.json or .env* files')
    : NO_VERDICT;
};

const evaluateShell = ({ program, argList, cwd, context }) => {
  const flagIndex = argList.findIndex((word) => /^-[A-Za-z]*c[A-Za-z]*$/.test(word.value));
  const script = flagIndex === NOT_FOUND_INDEX ? undefined : argList[flagIndex + ONE_ARG];

  if (script === undefined) {
    return NO_VERDICT;
  }

  return script.isDynamic
    ? prepareVerdict(DECISION.DENY, `${program} -c with a variable script cannot be checked`)
    : evaluateCommand({ ...context, command: script.value, cwd });
};

const evaluateEval = ({ argList, cwd, context }) =>
  argList.some((word) => word.isDynamic)
    ? prepareVerdict(DECISION.DENY, 'eval with a variable cannot be checked')
    : evaluateCommand({ ...context, command: listValue(argList).join(' '), cwd });

const evaluateExport = ({ argList }) =>
  argList.some((word) => checkIsHuskyOff(word.value))
    ? prepareVerdict(DECISION.DENY, 'HUSKY=0 switches the git hooks off')
    : NO_VERDICT;

const evaluateNode = ({ argList }) => {
  const [scriptPath, ...restList] = listValue(argList);

  return scriptPath === undefined ? NO_VERDICT : evaluateScriptGuard(scriptPath, restList);
};

const evaluateKill = () =>
  prepareVerdict(DECISION.ASK, 'killing a process may hit another worktree or the owner');

const PROGRAM_EVALUATOR_MAP = new Map([
  ...[...SHELL_SET].map((program) => [program, evaluateShell]),
  ...[...KILL_SET].map((program) => [program, evaluateKill]),
  ['eval', evaluateEval],
  ['export', evaluateExport],
  ['declare', evaluateExport],
  ['typeset', evaluateExport],
  ['git', evaluateGit],
  ['gh', evaluateGh],
  ['docker', evaluateDocker],
  ['pnpm', evaluatePnpm],
  ['node', evaluateNode],
  ['rm', evaluateRm],
]);

const evaluateProgram = ({ program, ...invocation }) => {
  const evaluate = PROGRAM_EVALUATOR_MAP.get(program);

  return evaluate === undefined ? NO_VERDICT : evaluate({ program, ...invocation });
};

const evaluateSegment = ({ wordList, redirectTargetList, cwd, context }) => {
  const {
    wordList: commandWordList,
    isElsewhere,
    hasGitLocation,
    verdict: prefixVerdict,
  } = stripPrefix(wordList);
  const [programWord, ...argList] = commandWordList;

  if (programWord === undefined) {
    return pickStronger(
      prefixVerdict,
      evaluateProtectedWrite({ program: '', argList: [], redirectTargetList }),
    );
  }

  const program = basename(programWord.value);
  const protectedWriteVerdict = evaluateProtectedWrite({ program, argList, redirectTargetList });

  return protectedWriteVerdict.decision === DECISION.DENY
    ? protectedWriteVerdict
    : pickStronger(
        prefixVerdict,
        evaluateProgram({
          program,
          argList,
          cwd: isElsewhere ? null : cwd,
          context: { ...context, hasGitLocation: context.hasGitLocation || hasGitLocation },
        }),
      );
};

const getSegmentCwd = ({ wordList, cwd, home }) => {
  const { wordList: commandWordList } = stripPrefix(wordList);
  const [programWord, ...argList] = commandWordList;

  return programWord?.value === 'cd' || programWord?.value === 'pushd'
    ? getNextCwd({ argList, cwd, home })
    : cwd;
};

// `export GIT_DIR=x`, and an assignment on its own, which a later `export GIT_DIR` can publish.
const checkSetsGitLocation = ({ wordList }) => {
  const { wordList: commandWordList, hasGitLocation } = stripPrefix(wordList);
  const [program, ...valueList] = listValue(commandWordList);

  return program === undefined
    ? hasGitLocation
    : PROGRAM_EVALUATOR_MAP.get(program) === evaluateExport &&
        valueList.some((value) => GIT_LOCATION_ASSIGNMENT_PATTERN.test(value));
};

const evaluateSegmentList = ({ segmentList, cwd, context }) => {
  const firstLocationIndex = segmentList.findIndex(checkSetsGitLocation);
  let currentCwd = cwd;
  let verdict = NO_VERDICT;

  for (const [index, { wordList, redirectTargetList, isNested }] of segmentList.entries()) {
    const isAfterLocation = firstLocationIndex !== NOT_FOUND_INDEX && index > firstLocationIndex;

    currentCwd = isNested
      ? currentCwd
      : getSegmentCwd({ wordList, cwd: currentCwd, home: context.home });
    verdict = pickStronger(
      verdict,
      evaluateSegment({
        wordList,
        redirectTargetList,
        cwd: currentCwd,
        context: { ...context, hasGitLocation: context.hasGitLocation || isAfterLocation },
      }),
    );

    if (verdict.decision === DECISION.DENY) {
      return verdict;
    }
  }

  return verdict;
};

const tryParseScript = (command) => {
  try {
    return { segmentList: parseScript(command) };
  } catch (error) {
    return { errorMessage: error.message };
  }
};

const PUSH_STAMP_PATTERN = /push-verified/iu;
const PUSH_STAMP_ALL_PATTERN = new RegExp(PUSH_STAMP_PATTERN, 'giu');
const LITERAL_WORD = '[A-Za-z0-9_./][A-Za-z0-9_./-]*';
const LITERAL_TEXT = '[A-Za-z0-9_./][A-Za-z0-9_./ -]*';
const OUTPUT_CUT = String.raw`(?: \| (?:(?:head|tail)(?: -(?:n ?)?\d+)?|wc(?: -l)?))?`;
/*
 * T-132: the one call that may name the push stamp is a single search for literal text, after an
 * optional `cd`, with an optional cut of its result. The raw command has to match as a whole. No
 * character in it means anything to the shell, so what the guard reads is what runs, and a line
 * that the search prints holds the name, which the stamp file does not. That is why `-v`, `-e`,
 * `-f`, `-O`, long options, a glob and an alternative in the pattern are left out.
 */
const STAMP_NAME_SEARCH_PATTERN = new RegExp(
  [
    `^(?:cd ${LITERAL_WORD} && )?(?:git )?grep`,
    String.raw`(?: -(?:[EFHIachilnorswx]+|[ABCm] ?\d+))*`,
    ` (?:'(?<single>${LITERAL_TEXT})'|"(?<double>${LITERAL_TEXT})"|(?<bare>${LITERAL_WORD}))`,
    `(?: (?:--|${LITERAL_WORD}))*`,
    '(?: 2>/dev/null)?',
    `${OUTPUT_CUT}$`,
  ].join(''),
);
const CLEAN_WORD = `(?:-[dfnqxX]+|--(?:dry-run|force|quiet)|${LITERAL_WORD})`;
/*
 * T-134: a dry run of `git clean` deletes nothing, with `-f` too. It passes only as the whole call,
 * for the same reason as the search above: `eval`, `xargs`, a redirect or a glob (`-n(N)` in zsh)
 * can hand git other words than the guard reads. An option that is not in the list can hide `-f` or
 * make `-n` a value. Without `-f` the call is not safe either: `clean.requireForce` can be off.
 */
const CLEAN_DRY_RUN_CALL_PATTERN = new RegExp(
  [
    `^(?:cd ${LITERAL_WORD} && )?git(?: -C ${LITERAL_WORD})? clean`,
    `(?: ${CLEAN_WORD})* (?:--dry-run|-[dfqxX]*n[dfnqxX]*)(?: ${CLEAN_WORD})*`,
    `(?: --(?: ${LITERAL_WORD})*)?`,
    '(?: 2>(?:/dev/null|&1))?',
    `${OUTPUT_CUT}$`,
  ].join(''),
);

const countStampNames = (text) => text.match(PUSH_STAMP_ALL_PATTERN)?.length ?? EMPTY_LENGTH;

const checkOnlySearchesStampName = (command) => {
  const { single, double, bare } = STAMP_NAME_SEARCH_PATTERN.exec(command.trim())?.groups ?? {};

  return countStampNames(single ?? double ?? bare ?? '') === countStampNames(command);
};

export const evaluateCommand = ({
  command,
  cwd,
  getToplevel,
  getCurrentBranch,
  getRealPath = readRealPath,
  listWorktreePaths = listWorktreePathList,
  checkIsTrackedPath = checkIsTrackedGitPath,
  isSoleSegment = true,
  hasGitLocation = false,
  // Read from the outermost command only: `eval` and `bash -c` hand the answer on in the context.
  isDryRunCleanCall = CLEAN_DRY_RUN_CALL_PATTERN.test(command.trim()),
  home = homedir(),
}) => {
  const { segmentList, errorMessage } = tryParseScript(command);

  if (PUSH_STAMP_PATTERN.test(command) && !checkOnlySearchesStampName(command)) {
    return prepareVerdict(
      DECISION.DENY,
      'the push stamp is written only by pnpm push; touching it by hand is a --no-verify (to find its name in the sources, run one plain grep or git grep as the whole call)',
    );
  }

  if (segmentList === undefined) {
    return prepareVerdict(
      DECISION.DENY,
      `the command could not be parsed safely (${errorMessage})`,
    );
  }

  return evaluateSegmentList({
    segmentList,
    cwd: cwd ?? null,
    context: {
      getToplevel,
      getCurrentBranch,
      getRealPath,
      listWorktreePaths,
      checkIsTrackedPath,
      isSoleSegment: isSoleSegment && segmentList.length === SINGLE_COUNT,
      hasGitLocation,
      isDryRunCleanCall,
      home,
    },
  });
};

const runGit = (cwd, argList) => {
  try {
    return execFileSync('git', ['-C', cwd, ...argList], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
};

export const getToplevel = (cwd) => runGit(cwd, ['rev-parse', '--show-toplevel']);

export const listWorktreePathList = (cwd) =>
  runGit(cwd, ['worktree', 'list', '--porcelain'])
    ?.split('\n')
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length)) ?? null;

export const checkIsTrackedGitPath = (cwd, path) =>
  (runGit(cwd, ['ls-files', '--', path]) ?? '') !== '';

export const readRealPath = (path) => {
  try {
    return realpathSync.native(path);
  } catch {
    return null;
  }
};

export const getCurrentBranch = (cwd) =>
  runGit(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD']);

export const formatHookOutput = (verdict) => {
  if (verdict.decision === DECISION.DENY) {
    return {
      exitCode: EXIT_BLOCK,
      stdoutText: '',
      stderrText: `guard-bash: blocked: ${verdict.reason}\n`,
    };
  }

  if (verdict.decision === DECISION.ASK) {
    const payload = {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `guard-bash: ${verdict.reason}`,
      },
    };

    return { exitCode: 0, stdoutText: `${JSON.stringify(payload)}\n`, stderrText: '' };
  }

  return { exitCode: 0, stdoutText: '', stderrText: '' };
};

const tryParseInput = (inputText) => {
  try {
    return { input: JSON.parse(inputText) };
  } catch {
    return null;
  }
};

export const main = (inputText) => {
  const parsed = tryParseInput(inputText);

  if (parsed === null) {
    return formatHookOutput(prepareVerdict(DECISION.DENY, 'the hook input is not valid JSON'));
  }

  const { input } = parsed;

  if (input?.tool_name !== 'Bash') {
    return formatHookOutput(NO_VERDICT);
  }

  const command = input.tool_input?.command;

  if (typeof command !== 'string') {
    return formatHookOutput(prepareVerdict(DECISION.DENY, 'the Bash command is missing'));
  }

  return formatHookOutput(
    evaluateCommand({ command, cwd: input.cwd ?? null, getToplevel, getCurrentBranch }),
  );
};

const readStdin = async () => {
  let text = '';

  for await (const chunk of stdin) {
    text += chunk;
  }

  return text;
};

const [, scriptPath] = argv;

if (scriptPath !== undefined && import.meta.url === pathToFileURL(scriptPath).href) {
  try {
    const { exitCode, stdoutText, stderrText } = main(await readStdin());
    stdout.write(stdoutText);
    stderr.write(stderrText);
    exit(exitCode);
  } catch (error) {
    stderr.write(`guard-bash: blocked: the hook failed (${error.message})\n`);
    exit(EXIT_BLOCK);
  }
}
