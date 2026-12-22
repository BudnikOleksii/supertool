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

const ASSIGNMENT_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*=/;
const HOOKS_PATH_PATTERN = /^core\.hookspath(=|$)/i;
const GLOB_PATTERN = /[*?[]/;
const DIGITS_PATTERN = /^\d+$/;
const SCRATCH_DIRECTORY = '.afk/scratch';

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
const PROTECTED_FILE_PATTERN = /(^|\/)(\.claude\/settings[^/]*\.json|\.env[^/]*)$/;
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
const XARGS_VALUE_OPTION_SET = new Set(['-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a']);
const TIMEOUT_VALUE_OPTION_SET = new Set(['-s', '-k', '--signal', '--kill-after']);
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

const createLexer = (text) => {
  const segmentList = [];
  let index = 0;

  const findClosing = (open, close, start) => {
    let depth = 1;
    let position = start;

    while (position < text.length) {
      const char = text[position];

      if (char === '\\') {
        position += 2;
        continue;
      }

      if (char === "'") {
        const end = text.indexOf("'", position + 1);

        if (end === -1) {
          throw new ParseError('unterminated single quote');
        }

        position = end + 1;
        continue;
      }

      if (char === open) {
        depth += 1;
      } else if (char === close) {
        depth -= 1;

        if (depth === 0) {
          return position;
        }
      }

      position += 1;
    }

    throw new ParseError(`unterminated ${open}`);
  };

  const parseNested = (innerText) => {
    for (const segment of parseScript(innerText)) {
      segmentList.push({ ...segment, isNested: true });
    }
  };

  const readSubstitution = () => {
    if (text[index + 2] === '(') {
      const end = findClosing('(', ')', index + 3);
      index = text[end + 1] === ')' ? end + 2 : end + 1;

      return;
    }

    const end = findClosing('(', ')', index + 2);
    parseNested(text.slice(index + 2, end));
    index = end + 1;
  };

  const readBacktick = () => {
    let end = index + 1;

    while (end < text.length && text[end] !== '`') {
      end += text[end] === '\\' ? 2 : 1;
    }

    if (end >= text.length) {
      throw new ParseError('unterminated backtick');
    }

    parseNested(text.slice(index + 1, end).replaceAll('\\`', '`'));
    index = end + 1;
  };

  let wordList = [];
  let redirectTargetList = [];
  let buffer = '';
  let isWordStarted = false;
  let isDynamic = false;
  let isRedirectTarget = false;
  let pendingHeredocList = [];

  const endWord = () => {
    if (!isWordStarted) {
      return;
    }

    if (isRedirectTarget) {
      redirectTargetList.push({ value: buffer, isDynamic });
      isRedirectTarget = false;
    } else {
      wordList.push({ value: buffer, isDynamic });
    }

    buffer = '';
    isWordStarted = false;
    isDynamic = false;
  };

  const endSegment = () => {
    endWord();

    if (wordList.length > 0 || redirectTargetList.length > 0) {
      segmentList.push({ wordList, redirectTargetList, isNested: false });
    }

    wordList = [];
    redirectTargetList = [];
  };

  const skipHeredocBodies = () => {
    for (const { delimiter, isTabStripped } of pendingHeredocList) {
      let isClosed = false;

      while (index < text.length) {
        const lineEnd = text.indexOf('\n', index);
        const line = text.slice(index, lineEnd === -1 ? text.length : lineEnd);
        index = lineEnd === -1 ? text.length : lineEnd + 1;

        if ((isTabStripped ? line.replace(/^\t+/, '') : line) === delimiter) {
          isClosed = true;
          break;
        }
      }

      if (!isClosed) {
        throw new ParseError(`unterminated heredoc ${delimiter}`);
      }
    }

    pendingHeredocList = [];
  };

  const readHeredocDelimiter = () => {
    while (text[index] === ' ' || text[index] === '\t') {
      index += 1;
    }

    let delimiter = '';

    while (index < text.length && !/[\s;&|<>()]/.test(text[index])) {
      const char = text[index];

      if (char === "'" || char === '"') {
        const end = text.indexOf(char, index + 1);

        if (end === -1) {
          throw new ParseError('unterminated heredoc delimiter quote');
        }

        delimiter += text.slice(index + 1, end);
        index = end + 1;
        continue;
      }

      if (char === '\\') {
        delimiter += text[index + 1] ?? '';
        index += 2;
        continue;
      }

      delimiter += char;
      index += 1;
    }

    if (delimiter === '') {
      throw new ParseError('heredoc without a delimiter');
    }

    return delimiter;
  };

  const readDoubleQuoted = () => {
    index += 1;

    while (index < text.length) {
      const char = text[index];

      if (char === '"') {
        index += 1;

        return;
      }

      if (char === '\\') {
        const next = text[index + 1];
        buffer += '$`"\\\n'.includes(next) ? next : `\\${next ?? ''}`;
        index += 2;
        continue;
      }

      if (char === '$' && text[index + 1] === '(') {
        isDynamic = true;
        buffer += PLACEHOLDER;
        readSubstitution();
        continue;
      }

      if (char === '`') {
        isDynamic = true;
        buffer += PLACEHOLDER;
        readBacktick();
        continue;
      }

      if (char === '$') {
        isDynamic = true;
      }

      buffer += char;
      index += 1;
    }

    throw new ParseError('unterminated double quote');
  };

  const readRedirect = () => {
    if (DIGITS_PATTERN.test(buffer) && !isDynamic) {
      buffer = '';
      isWordStarted = false;
    } else {
      endWord();
    }

    index += 1;

    if (text[index] === '>' || text[index] === '|') {
      index += 1;
    }

    if (text[index] === '&') {
      index += 1;

      if (/[\d-]/.test(text[index] ?? '')) {
        while (/[\d-]/.test(text[index] ?? '')) {
          index += 1;
        }

        return;
      }
    }

    isRedirectTarget = true;
  };

  const run = () => {
    while (index < text.length) {
      const char = text[index];
      const next = text[index + 1];

      if (char === ' ' || char === '\t') {
        endWord();
        index += 1;
        continue;
      }

      if (char === '\n') {
        endSegment();
        index += 1;
        skipHeredocBodies();
        continue;
      }

      if (char === '#' && !isWordStarted) {
        const lineEnd = text.indexOf('\n', index);
        index = lineEnd === -1 ? text.length : lineEnd;
        continue;
      }

      if (char === '\\') {
        if (next === '\n') {
          index += 2;
          continue;
        }

        buffer += next ?? '';
        isWordStarted = true;
        index += 2;
        continue;
      }

      if (char === "'") {
        const end = text.indexOf("'", index + 1);

        if (end === -1) {
          throw new ParseError('unterminated single quote');
        }

        buffer += text.slice(index + 1, end);
        isWordStarted = true;
        index = end + 1;
        continue;
      }

      if (char === '"') {
        isWordStarted = true;
        readDoubleQuoted();
        continue;
      }

      if (char === '$' && next === '(') {
        isWordStarted = true;
        isDynamic = true;
        buffer += PLACEHOLDER;
        readSubstitution();
        continue;
      }

      if (char === '`') {
        isWordStarted = true;
        isDynamic = true;
        buffer += PLACEHOLDER;
        readBacktick();
        continue;
      }

      if (char === '$') {
        isWordStarted = true;
        isDynamic = true;
        buffer += char;
        index += 1;
        continue;
      }

      if (char === '<') {
        if (next === '<' && text[index + 2] === '<') {
          endWord();
          index += 3;
          isRedirectTarget = true;
          continue;
        }

        if (next === '<') {
          endWord();
          const isTabStripped = text[index + 2] === '-';
          index += isTabStripped ? 3 : 2;
          pendingHeredocList.push({ delimiter: readHeredocDelimiter(), isTabStripped });
          continue;
        }

        endWord();
        index += next === '(' ? 0 : 1;

        if (next === '(') {
          const end = findClosing('(', ')', index + 2);
          parseNested(text.slice(index + 2, end));
          index = end + 1;
          continue;
        }

        isRedirectTarget = true;
        continue;
      }

      if (char === '>') {
        if (next === '(') {
          endWord();
          const end = findClosing('(', ')', index + 2);
          parseNested(text.slice(index + 2, end));
          index = end + 1;
          continue;
        }

        readRedirect();
        continue;
      }

      if (char === '&' && next === '>') {
        endWord();
        index += text[index + 2] === '>' ? 3 : 2;
        isRedirectTarget = true;
        continue;
      }

      if (char === ';' || char === '&' || char === '|' || char === '(' || char === ')') {
        endSegment();
        index += 1;
        continue;
      }

      buffer += char;
      isWordStarted = true;
      index += 1;
    }

    endSegment();

    if (pendingHeredocList.length > 0) {
      throw new ParseError('heredoc without a body');
    }

    return segmentList;
  };

  return { run };
};

export const parseScript = (text) => createLexer(text).run();

const checkIsAssignment = (value) => ASSIGNMENT_PATTERN.test(value);

const checkIsHuskyOff = (value) => /^HUSKY=(0|false)$/.test(value);

const stripPrefix = (wordList) => {
  const remainingList = [...wordList];
  let verdict = NO_VERDICT;

  const skipOptions = (valueOptionSet = new Set()) => {
    while (remainingList[0]?.value.startsWith('-')) {
      const option = remainingList.shift().value;

      if (valueOptionSet.has(option)) {
        remainingList.shift();
      }
    }
  };

  const skipAssignments = () => {
    while (remainingList[0] && checkIsAssignment(remainingList[0].value)) {
      const assignment = remainingList.shift().value;

      if (checkIsHuskyOff(assignment)) {
        verdict = prepareVerdict(DECISION.DENY, 'HUSKY=0 switches the git hooks off');
      }
    }
  };

  let isChanged = true;

  while (isChanged && remainingList.length > 0) {
    isChanged = true;
    skipAssignments();
    const head = remainingList[0]?.value;

    if (head === undefined) {
      break;
    }

    if (PLAIN_WRAPPER_SET.has(head)) {
      remainingList.shift();
    } else if (head === 'env') {
      remainingList.shift();
      skipOptions(new Set(['-u', '-C', '-S']));
    } else if (head === 'sudo' || head === 'stdbuf') {
      remainingList.shift();
      skipOptions(new Set(['-u', '-g']));
    } else if (head === 'nice') {
      remainingList.shift();
      skipOptions(new Set(['-n']));
    } else if (head === 'timeout') {
      remainingList.shift();
      skipOptions(TIMEOUT_VALUE_OPTION_SET);
      remainingList.shift();
    } else if (head === 'xargs') {
      remainingList.shift();
      skipOptions(XARGS_VALUE_OPTION_SET);
    } else {
      isChanged = false;
    }
  }

  return { wordList: remainingList, verdict };
};

const listValue = (wordList) => wordList.map((word) => word.value);

const checkHasShortFlag = (value, flag) =>
  /^-[A-Za-z]+$/.test(value) && !value.startsWith('--') && value.slice(1).includes(flag);

const normalizeBranchName = (refName) =>
  refName.startsWith(BRANCH_REF_PREFIX) ? refName.slice(BRANCH_REF_PREFIX.length) : refName;

const parseGitInvocation = (argList, cwd) => {
  let gitCwd = cwd;
  let position = 0;
  let verdict = NO_VERDICT;

  while (position < argList.length && argList[position].value.startsWith('-')) {
    const option = argList[position].value;
    const [optionName, inlineValue] = option.split(/=(.*)/s);
    const hasSeparateValue = GIT_GLOBAL_VALUE_OPTION_SET.has(option);
    const value = hasSeparateValue ? argList[position + 1] : undefined;

    if (option === '-C' && value) {
      gitCwd = value.isDynamic || gitCwd === null ? null : resolve(gitCwd, value.value);
    }

    if (
      (option === '-c' && value && HOOKS_PATH_PATTERN.test(value.value)) ||
      (optionName === '--config-env' && HOOKS_PATH_PATTERN.test(inlineValue ?? value?.value ?? ''))
    ) {
      verdict = prepareVerdict(
        DECISION.DENY,
        'overriding core.hooksPath switches the git hooks off',
      );
    }

    position += hasSeparateValue ? 2 : 1;
  }

  return {
    gitCwd,
    subcommand: argList[position]?.value,
    subArgList: argList.slice(position + 1),
    verdict,
  };
};

const evaluateCommit = (valueList) => {
  for (let position = 0; position < valueList.length; position += 1) {
    const value = valueList[position];

    if (value === '--') {
      break;
    }

    if (value.startsWith('--') || !value.startsWith('-') || value === '-') {
      continue;
    }

    for (const flag of value.slice(1)) {
      if (flag === 'n') {
        return prepareVerdict(DECISION.DENY, 'git commit -n skips the git hooks (--no-verify)');
      }

      if (COMMIT_VALUE_SHORT_SET.has(flag)) {
        if (value.endsWith(flag)) {
          position += 1;
        }

        break;
      }
    }
  }

  return NO_VERDICT;
};

const evaluatePush = ({ valueList, gitCwd, getCurrentBranch }) => {
  const positionalList = [];

  for (let position = 0; position < valueList.length; position += 1) {
    const value = valueList[position];

    if (value === '--') {
      positionalList.push(...valueList.slice(position + 1));
      break;
    }

    if (
      value.startsWith('--force-with-lease') ||
      PUSH_FORCE_LONG_SET.has(value) ||
      checkHasShortFlag(value, 'f')
    ) {
      return prepareVerdict(DECISION.DENY, 'force-push is never allowed');
    }

    if (PUSH_VALUE_OPTION_SET.has(value)) {
      position += 1;
      continue;
    }

    if (!value.startsWith('-')) {
      positionalList.push(value);
    }
  }

  const refspecList = positionalList.slice(1);

  if (refspecList.some((refspec) => refspec.startsWith('+'))) {
    return prepareVerdict(DECISION.DENY, 'a +refspec is a force-push');
  }

  const currentBranch = gitCwd === null ? null : getCurrentBranch(gitCwd);
  const targetList =
    refspecList.length === 0
      ? [currentBranch]
      : refspecList.map((refspec) => {
          const target = refspec.includes(':')
            ? refspec.slice(refspec.lastIndexOf(':') + 1)
            : refspec;

          return target === 'HEAD' ? currentBranch : normalizeBranchName(target);
        });

  if (targetList.includes(MAIN_BRANCH)) {
    return prepareVerdict(DECISION.DENY, 'pushing to main is never allowed; open a PR');
  }

  if (refspecList.length === 0 && gitCwd === null) {
    return prepareVerdict(DECISION.DENY, 'cannot tell which branch a bare git push targets');
  }

  return NO_VERDICT;
};

// T-93: a reviewer's scratch worktree (`.afk/scratch/<name>` of the current checkout) is
// throw-away by definition, so `git worktree remove --force` may drop it. It must be the only
// command of the call, one literal direct child of that directory, with no `..` and no symlink
// on the way, and itself a registered worktree: git matches an unregistered argument against
// the last path components of the other worktrees, which could pick a live one.
const checkIsScratchWorktree = ({
  subArgList,
  gitCwd,
  getToplevel,
  getRealPath,
  listWorktreePaths,
  isSoleSegment,
}) => {
  const optionEnd = subArgList.findIndex((word) => word.value === '--');
  const pathList = subArgList.filter(
    (word, index) =>
      word.value !== '--' &&
      ((optionEnd !== -1 && index > optionEnd) || !word.value.startsWith('-')),
  );

  if (!isSoleSegment || pathList.length !== 1 || gitCwd === null) {
    return false;
  }

  const [pathWord] = pathList;

  if (
    pathWord.isDynamic ||
    pathWord.value.startsWith('~') ||
    pathWord.value.split('/').includes('..')
  ) {
    return false;
  }

  const toplevel = getToplevel(gitCwd);

  if (toplevel === null) {
    return false;
  }

  const target = resolve(gitCwd, pathWord.value);

  if (dirname(target) !== resolve(toplevel, SCRATCH_DIRECTORY)) {
    return false;
  }

  const realToplevel = getRealPath(toplevel);
  const realTarget = getRealPath(target);

  if (
    realToplevel === null ||
    realTarget === null ||
    realTarget !== resolve(realToplevel, relative(toplevel, target))
  ) {
    return false;
  }

  return (listWorktreePaths(gitCwd) ?? []).some((path) => getRealPath(path) === realTarget);
};

const evaluateGit = ({ argList, cwd, context }) => {
  const { getCurrentBranch } = context;
  const { gitCwd, subcommand, subArgList, verdict } = parseGitInvocation(argList, cwd);
  const valueList = listValue(subArgList);

  if (verdict.decision !== DECISION.NONE) {
    return verdict;
  }

  if (valueList.includes('--no-verify')) {
    return prepareVerdict(DECISION.DENY, '--no-verify skips the git hooks');
  }

  switch (subcommand) {
    case 'commit':
      return evaluateCommit(valueList);
    case 'push':
      return evaluatePush({ valueList, gitCwd, getCurrentBranch });
    case 'config':
      return valueList.some((value) => HOOKS_PATH_PATTERN.test(value)) &&
        !valueList.includes('--get')
        ? prepareVerdict(DECISION.DENY, 'changing core.hooksPath switches the git hooks off')
        : NO_VERDICT;
    case 'checkout': {
      const isDestructive =
        valueList.includes('--') ||
        valueList.includes('.') ||
        valueList.some(
          (value) => value === '--force' || checkHasShortFlag(value, 'f') || value === '-p',
        );

      return isDestructive
        ? prepareVerdict(DECISION.ASK, 'git checkout of paths overwrites uncommitted work')
        : NO_VERDICT;
    }
    case 'restore': {
      const isStagedOnly =
        valueList.some((value) => value === '--staged' || value === '-S') &&
        !valueList.some((value) => value === '--worktree' || value === '-W');

      return isStagedOnly
        ? NO_VERDICT
        : prepareVerdict(DECISION.ASK, 'git restore overwrites uncommitted work');
    }
    case 'reset':
      return valueList.includes('--hard')
        ? prepareVerdict(DECISION.ASK, 'git reset --hard discards uncommitted work')
        : NO_VERDICT;
    case 'clean':
      return valueList.some((value) => value === '--force' || checkHasShortFlag(value, 'f'))
        ? prepareVerdict(DECISION.ASK, 'git clean -f deletes untracked files')
        : NO_VERDICT;
    case 'stash':
      return ['list', 'show'].includes(valueList[0])
        ? NO_VERDICT
        : prepareVerdict(DECISION.ASK, 'the stash stack is shared by every worktree');
    case 'worktree': {
      const isForceRemove =
        valueList[0] === 'remove' &&
        valueList.some((value) => value === '--force' || checkHasShortFlag(value, 'f'));
      const isScratch =
        isForceRemove &&
        checkIsScratchWorktree({ ...context, subArgList: subArgList.slice(1), gitCwd });

      return isForceRemove && !isScratch
        ? prepareVerdict(DECISION.ASK, 'git worktree remove --force discards uncommitted work')
        : NO_VERDICT;
    }
    case 'branch': {
      const isForceDelete =
        valueList.some((value) => checkHasShortFlag(value, 'D')) ||
        ((valueList.includes('--delete') ||
          valueList.some((value) => checkHasShortFlag(value, 'd'))) &&
          (valueList.includes('--force') ||
            valueList.some((value) => checkHasShortFlag(value, 'f'))));

      return isForceDelete
        ? prepareVerdict(DECISION.ASK, 'git branch -D deletes unmerged work')
        : NO_VERDICT;
    }
    default:
      return NO_VERDICT;
  }
};

const getGhApiMethod = (valueList) => {
  let method;
  let hasField = false;

  for (let position = 0; position < valueList.length; position += 1) {
    const value = valueList[position];

    if (value === '-X' || value === '--method') {
      method = valueList[position + 1];
      position += 1;
    } else if (value.startsWith('--method=')) {
      method = value.slice('--method='.length);
    } else if (value.startsWith('-X') && value.length > 2) {
      method = value.slice(2);
    } else if (
      GH_FIELD_OPTION_SET.has(value) ||
      [...GH_FIELD_OPTION_SET].some((option) => value.startsWith(`${option}=`)) ||
      /^-[fF].+/.test(value)
    ) {
      hasField = true;
    }
  }

  return (method ?? (hasField ? 'POST' : 'GET')).toUpperCase();
};

const evaluateGh = (argList) => {
  const valueList = listValue(argList).filter(
    (value, position, list) =>
      !(
        value === '-R' ||
        value === '--repo' ||
        list[position - 1] === '-R' ||
        list[position - 1] === '--repo'
      ),
  );
  const [top, sub] = valueList;

  if (top === undefined || GH_READ_ONLY_TOP_SET.has(top)) {
    return NO_VERDICT;
  }

  if (top === 'api') {
    return getGhApiMethod(valueList.slice(1)) === 'GET'
      ? NO_VERDICT
      : prepareVerdict(DECISION.ASK, 'a non-GET gh api call writes to GitHub');
  }

  return GH_READ_ONLY_MAP[top]?.has(sub)
    ? NO_VERDICT
    : prepareVerdict(
        DECISION.ASK,
        `gh ${top} ${sub ?? ''}`.trim() + ' writes to GitHub or is not on the read-only list',
      );
};

const evaluateDocker = (argList) => {
  const valueList = listValue(argList);
  let position = 0;

  while (valueList[position]?.startsWith('-')) {
    position += DOCKER_GLOBAL_VALUE_OPTION_SET.has(valueList[position]) ? 2 : 1;
  }

  const sub = valueList[position];
  const verb = valueList[position + 1];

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

const evaluatePnpm = (argList) => {
  const valueList = listValue(argList);
  let position = 0;

  while (valueList[position]?.startsWith('-')) {
    position += PNPM_VALUE_OPTION_SET.has(valueList[position]) ? 2 : 1;
  }

  if (valueList[position] === 'run') {
    position += 1;
  }

  const command = valueList[position];
  const restList = valueList.slice(position + 1);

  if ((command === 'install' || command === 'i') && valueList.includes('--fix-lockfile')) {
    return prepareVerdict(
      DECISION.DENY,
      'pnpm install --fix-lockfile silently re-resolves transitive dependencies',
    );
  }

  return command === undefined ? NO_VERDICT : evaluateScriptGuard(command, restList);
};

const expandHome = (path, home) =>
  path === '~' ? home : path.startsWith('~/') ? `${home}${path.slice(1)}` : path;

const checkIsInside = (path, root) => path.startsWith(`${root}${sep}`);

const evaluateRm = ({ argList, cwd, getToplevel, home }) => {
  const targetList = [];
  let isRecursive = false;
  let isOptionEnd = false;

  for (const word of argList) {
    if (!isOptionEnd && word.value === '--') {
      isOptionEnd = true;
    } else if (!isOptionEnd && word.value.startsWith('--')) {
      isRecursive ||= word.value === '--recursive';
    } else if (!isOptionEnd && word.value.startsWith('-') && word.value.length > 1) {
      isRecursive ||= /[rR]/.test(word.value);
    } else {
      targetList.push(word);
    }
  }

  if (!isRecursive) {
    return NO_VERDICT;
  }

  const toplevel = cwd === null ? null : getToplevel(cwd);

  if (toplevel === null) {
    return prepareVerdict(
      DECISION.DENY,
      'rm -r is allowed only inside a git checkout whose location is known',
    );
  }

  for (const word of targetList) {
    if (word.isDynamic) {
      return prepareVerdict(
        DECISION.DENY,
        'rm -r with a variable or substitution in the path cannot be checked',
      );
    }

    const expandedPath = expandHome(word.value, home);
    const globIndex = expandedPath.search(GLOB_PATTERN);
    const isGlob = globIndex !== -1;
    const fixedPart = isGlob
      ? expandedPath.slice(0, expandedPath.lastIndexOf('/', globIndex) + 1)
      : expandedPath;
    const absolutePath = resolve(cwd, fixedPart === '' ? '.' : fixedPart);
    const isAllowed = isGlob
      ? absolutePath === toplevel || checkIsInside(absolutePath, toplevel)
      : checkIsInside(absolutePath, toplevel);

    if (!isAllowed) {
      return prepareVerdict(
        DECISION.DENY,
        `rm -r outside the current checkout (${toplevel}) is never allowed: ${word.value}`,
      );
    }
  }

  return NO_VERDICT;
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
    ...(DESTINATION_WRITER_SET.has(program) ? positionalList.slice(-1) : []),
  ];

  return writtenList.some((word) => checkIsProtectedFile(word.value))
    ? prepareVerdict(DECISION.DENY, 'agents never write .claude/settings*.json or .env* files')
    : NO_VERDICT;
};

const evaluateSegment = ({ wordList, redirectTargetList = [], cwd, context }) => {
  const { wordList: commandWordList, verdict: prefixVerdict } = stripPrefix(wordList);
  const [programWord, ...argList] = commandWordList;

  if (programWord === undefined) {
    return pickStronger(
      prefixVerdict,
      evaluateProtectedWrite({ program: '', argList: [], redirectTargetList }),
    );
  }

  const program = basename(programWord.value);
  const protectedWriteVerdict = evaluateProtectedWrite({ program, argList, redirectTargetList });

  if (protectedWriteVerdict.decision === DECISION.DENY) {
    return protectedWriteVerdict;
  }

  const evaluate = () => {
    if (SHELL_SET.has(program)) {
      const flagIndex = argList.findIndex((word) => /^-[A-Za-z]*c[A-Za-z]*$/.test(word.value));
      const script = flagIndex === -1 ? undefined : argList[flagIndex + 1];

      if (script === undefined) {
        return NO_VERDICT;
      }

      return script.isDynamic
        ? prepareVerdict(DECISION.DENY, `${program} -c with a variable script cannot be checked`)
        : evaluateCommand({ ...context, command: script.value, cwd });
    }

    if (program === 'eval') {
      return argList.some((word) => word.isDynamic)
        ? prepareVerdict(DECISION.DENY, 'eval with a variable cannot be checked')
        : evaluateCommand({ ...context, command: listValue(argList).join(' '), cwd });
    }

    if (program === 'export' || program === 'declare' || program === 'typeset') {
      return argList.some((word) => checkIsHuskyOff(word.value))
        ? prepareVerdict(DECISION.DENY, 'HUSKY=0 switches the git hooks off')
        : NO_VERDICT;
    }

    if (program === 'git') {
      return evaluateGit({ argList, cwd, context });
    }

    if (program === 'gh') {
      return evaluateGh(argList);
    }

    if (program === 'docker') {
      return evaluateDocker(argList);
    }

    if (program === 'pnpm') {
      return evaluatePnpm(argList);
    }

    if (program === 'node' && argList[0]) {
      return evaluateScriptGuard(argList[0].value, listValue(argList.slice(1)));
    }

    if (program === 'rm') {
      return evaluateRm({ argList, cwd, getToplevel: context.getToplevel, home: context.home });
    }

    if (KILL_SET.has(program)) {
      return prepareVerdict(
        DECISION.ASK,
        'killing a process may hit another worktree or the owner',
      );
    }

    return NO_VERDICT;
  };

  return pickStronger(prefixVerdict, evaluate());
};

const PUSH_STAMP_PATTERN = /push-verified/iu;

export const evaluateCommand = ({
  command,
  cwd,
  getToplevel,
  getCurrentBranch,
  getRealPath = readRealPath,
  listWorktreePaths = listWorktreePathList,
  isSoleSegment = true,
  home = homedir(),
}) => {
  let segmentList;

  if (PUSH_STAMP_PATTERN.test(command)) {
    return prepareVerdict(
      DECISION.DENY,
      'the push stamp is written only by pnpm push; touching it by hand is a --no-verify',
    );
  }

  try {
    segmentList = parseScript(command);
  } catch (error) {
    return prepareVerdict(
      DECISION.DENY,
      `the command could not be parsed safely (${error.message})`,
    );
  }

  const context = {
    getToplevel,
    getCurrentBranch,
    getRealPath,
    listWorktreePaths,
    isSoleSegment: isSoleSegment && segmentList.length === 1,
    home,
  };
  let currentCwd = cwd ?? null;
  let verdict = NO_VERDICT;

  for (const { wordList, redirectTargetList, isNested } of segmentList) {
    const head = stripPrefix(wordList).wordList[0]?.value;

    if (!isNested && (head === 'cd' || head === 'pushd')) {
      currentCwd = getNextCwd({
        argList: stripPrefix(wordList).wordList.slice(1),
        cwd: currentCwd,
        home,
      });
    }

    verdict = pickStronger(
      verdict,
      evaluateSegment({ wordList, redirectTargetList, cwd: currentCwd, context }),
    );

    if (verdict.decision === DECISION.DENY) {
      return verdict;
    }
  }

  return verdict;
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

export const main = (inputText) => {
  let input;

  try {
    input = JSON.parse(inputText);
  } catch {
    return formatHookOutput(prepareVerdict(DECISION.DENY, 'the hook input is not valid JSON'));
  }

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

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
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
