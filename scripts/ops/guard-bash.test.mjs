import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  DECISION,
  evaluateCommand,
  formatHookOutput,
  getToplevel,
  main,
  parseScript,
} from './guard-bash.mjs';

const REPO = '/repo';
const HOME = '/home/agent';
const TRACKED_PATH_SET = new Set(['src', 'src/app.ts']);

const prepareContext = ({ branch = 'TOOLS-AI-06/tighten-permissions', cwd = REPO } = {}) => ({
  cwd,
  home: HOME,
  getToplevel: (path) => (path === REPO || path.startsWith(`${REPO}/`) ? REPO : null),
  getCurrentBranch: () => branch,
  getRealPath: (path) => path,
  listWorktreePaths: () => [
    REPO,
    `${REPO}/.afk/scratch/old-dto`,
    `${REPO}/.claude/worktrees/afk-team-lead-1`,
  ],
  checkIsTrackedPath: (gitCwd, path) => gitCwd === REPO && TRACKED_PATH_SET.has(path),
});

const getDecision = (command, options) =>
  evaluateCommand({ ...prepareContext(options), command }).decision;

const rootList = [];

const runGit = (root, argList) =>
  execFileSync('git', ['-C', root, ...argList], { stdio: 'ignore' });

const prepareDecide = (root) => (command) =>
  evaluateCommand({
    command,
    cwd: root,
    home: HOME,
    getToplevel,
    getCurrentBranch: () => 'TOOLS-1/x',
  }).decision;

const createScratchRepository = () => {
  const directory = mkdtempSync(join(tmpdir(), 'guard-scratch-'));
  const root = realpathSync(directory);

  rootList.push(root);
  runGit(root, ['init', '-q']);
  runGit(root, [
    '-c',
    'user.name=t',
    '-c',
    'user.email=t@t',
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    'x',
  ]);
  runGit(root, ['worktree', 'add', '-q', '--detach', '.afk/scratch/old-dto']);
  mkdirSync(join(root, '.afk/scratch/plain'));
  mkdirSync(join(root, 'other'));
  symlinkSync(join(root, 'other'), join(root, '.afk/scratch/link'));

  return root;
};

describe('parseScript', () => {
  it('splits compound commands and drops redirect targets', () => {
    const segmentList = parseScript('cd /repo && git status 2>&1 | head -5 > out.txt; echo done');

    expect(segmentList.map(({ wordList }) => wordList.map((word) => word.value))).toEqual([
      ['cd', '/repo'],
      ['git', 'status'],
      ['head', '-5'],
      ['echo', 'done'],
    ]);
  });

  it('skips heredoc bodies so data is never read as a command', () => {
    const segmentList = parseScript("git commit -F - <<'EOF'\ngit push --force\nEOF\necho after");

    expect(segmentList.map(({ wordList }) => wordList[0].value)).toEqual(['git', 'echo']);
  });

  it('parses command substitutions as nested commands', () => {
    const segmentList = parseScript('echo "$(git push -f)"');

    expect(
      segmentList.some(({ isNested, wordList }) => isNested && wordList[0].value === 'git'),
    ).toBe(true);
  });

  it('rejects an unterminated quote', () => {
    expect(() => parseScript("echo 'open")).toThrow('unterminated single quote');
  });
});

describe('evaluateCommand: blocked', () => {
  it.each([
    ['git push --force', 'git push --force'],
    ['git push -f after the remote', 'git push origin TOOLS-X/y -f'],
    ['a combined short flag', 'git push -uf origin TOOLS-X/y'],
    ['--force-with-lease', 'git push --force-with-lease origin TOOLS-X/y'],
    ['a +refspec', 'git push origin +TOOLS-X/y'],
    ['git -C with a force-push', 'git -C /repo push origin x --force'],
    ['push to main by name', 'git push origin main'],
    ['push to main through HEAD:main', 'git push origin HEAD:main'],
    ['push to refs/heads/main', 'git push origin feature:refs/heads/main'],
    ['push --all', 'git push --all origin'],
    ['git commit --no-verify', 'git commit --no-verify -m "x"'],
    ['git commit -n', 'git commit -n -m "x"'],
    ['git commit -an', 'git commit -an -m "x"'],
    ['git push --no-verify', 'git push --no-verify origin TOOLS-X/y'],
    ['core.hooksPath override', 'git -c core.hooksPath=/dev/null commit -m x'],
    ['core.hooksPath config', 'git config core.hooksPath /dev/null'],
    ['HUSKY=0 prefix', 'HUSKY=0 git commit -m x'],
    ['export HUSKY=0', 'export HUSKY=0; git commit -m x'],
    ['a force-push inside bash -c', `bash -c 'git push --force'`],
    ['a force-push inside a substitution', 'echo $(git push -f)'],
    ['a force-push behind env and timeout', 'env FOO=1 timeout 60 git push -f'],
    ['a variable bash -c script', 'bash -c "$CMD"'],
    ['a force-push inside a for loop', 'for remote in origin; do git push -f $remote x; done'],
    ['a force-push inside an if', 'if true; then git push --force; fi'],
    ['rm -rf outside the checkout', 'rm -rf /tmp/scratch'],
    ['rm -rf of the checkout itself', 'rm -rf .'],
    ['rm -rf of the home directory', 'rm -rf ~/projects'],
    ['rm -rf through a parent path', 'rm -rf ../other'],
    ['rm -rf after cd out of the checkout', 'cd /tmp && rm -rf build'],
    ['rm -rf with a variable', 'rm -rf "$DIR"'],
    ['rm -r with a root glob', 'rm -r /*'],
    ['pnpm install --fix-lockfile', 'pnpm install --fix-lockfile'],
    ['cp onto the project settings', 'cp /tmp/settings.json .claude/settings.json'],
    ['a redirect into local settings', 'echo {} > .claude/settings.local.json'],
    [
      'tee into a worktree settings file',
      'echo {} | tee .claude/worktrees/x/.claude/settings.json',
    ],
    ['sed -i on settings', "sed -i '' 's/a/b/' .claude/settings.json"],
    ['a redirect into .env', 'echo SECRET=1 >> apps/api/.env'],
    ['mv onto .env.local', 'mv /tmp/x .env.local'],
    ['mv of settings away', 'mv .claude/settings.json /tmp/x.json'],
    ['an unparsable command', "echo 'unterminated"],
  ])('blocks %s', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.DENY);
  });

  it('blocks a bare git push while on main', () => {
    expect(getDecision('git push', { branch: 'main' })).toBe(DECISION.DENY);
    expect(getDecision('git push origin HEAD', { branch: 'main' })).toBe(DECISION.DENY);
  });

  it.each([
    ['echo into it', 'echo \'{"sha":"x"}\' > .git/supertool-push-verified.json'],
    [
      'printf through tee',
      'printf x | tee "$(git rev-parse --git-dir)/supertool-push-verified.json"',
    ],
    ['node -e', "node -e \"require('fs').writeFileSync('supertool-push-verified.json', '')\""],
    ['cp from elsewhere', 'cp /tmp/stamp .git/worktrees/x/supertool-push-verified.json'],
    ['a heredoc', "cat > .git/supertool-push-verified.json <<'EOF'\n{}\nEOF"],
    ['another case', 'touch .git/SUPERTOOL-PUSH-VERIFIED.json'],
    ['reading it', 'cat .git/supertool-push-verified.json'],
  ])('blocks any command that touches the push stamp: %s', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.DENY);
  });

  it.each([
    ['grep', `grep -rn "supertool-NAME" scripts docs`],
    ['grep without a path', 'grep NAME'],
    ['single quotes', "grep -rniE 'the NAME.json file' scripts"],
    ['git grep', 'git grep -n NAME origin/main -- scripts'],
    ['a short count', 'grep -A3 -m1 NAME scripts/a'],
    ['context lines', 'grep -A 3 -m 1 NAME scripts/a'],
    ['a cd in front', 'cd /repo/scripts && git grep -ln NAME'],
    ['a cut result', 'grep -rn NAME scripts 2>/dev/null | head -5'],
    ['a counted result', 'grep -rn NAME scripts | wc -l'],
  ])('allows a text search for its name (T-132): %s', (_name, command) => {
    expect(getDecision(command.replaceAll('NAME', 'push-verified'))).toBe(DECISION.NONE);
  });

  it.each([
    ['the file as the searched one', 'grep sha .git/supertool-NAME.json'],
    ['the file next to the pattern', 'grep NAME .git/supertool-NAME.json'],
    ['a write next to the search', 'grep -rl NAME .git | xargs rm'],
    ['a delete after the search', 'grep -rl NAME scripts; rm -f .git/x'],
    ['a redirect of the search', 'grep -h NAME scripts/a > .git/x.json'],
    ['a redirect into the file', 'grep -h sha scripts/a > .git/supertool-NAME.json'],
    ['a variable with the name', 'grep NAME scripts; F=supertool-NAME.json cat scripts/a'],
    ['a heredoc with the name', "grep NAME scripts; cat <<'EOF'\nNAME\nEOF"],
    ['git grep that opens a program', 'git grep -Orm NAME'],
    ['git grep with a long program option', 'git grep --open-files-in-pager=rm NAME'],
    ['git with options before grep', 'git -c core.pager=rm grep NAME'],
    ['a search behind a wrapper', 'sudo grep NAME scripts'],
    ['a pattern glued to -e before the file', 'grep -esha .git/supertool-NAME.json'],
    ['a glued pattern in a group', 'grep -rnesha .git/supertool-NAME.json'],
    ['the file as the value of --include', 'grep -rh --include supertool-NAME.json sha .git'],
    ['the file after an unknown option', 'grep --binary-files text supertool-NAME.json sha'],
    ['a shortened long option', 'grep --inc supertool-NAME.json sha .git'],
    ['a program option in a group', 'git grep --no-index -nOrm -esha .git/supertool-NAME.json'],
    ['a program option in a group before the name', 'git grep -nOrm NAME'],
    ['a pattern option after the file', 'grep sha -e NAME .git/x'],
    ['a pattern with a variable in it', 'grep "$OPTION"NAME scripts'],
    ['a brace list that becomes two words', 'grep {sha,.git/supertool-NAME.json}'],
    ['a name after --', 'grep -n -- sha .git/supertool-NAME.json'],
    ['a pattern file', 'grep -f supertool-NAME.json scripts/a'],
    ['a glob in the pattern', 'grep -v .git/worktrees/*/supertool-NAME.json'],
    ['a glob without an option', 'grep .git/worktrees/?/supertool-NAME.json'],
    ['a glob in a path', 'grep NAME .git/*'],
    ['a split name', 'grep -v push-ver""ified .git/supertool-NAME.json'],
    ['an escaped name', String.raw`grep push-verifie\d .git/supertool-NAME.json`],
    ['the lines without the name', 'grep -rhv NAME .git'],
    ['the lines without the name, grouped', 'grep -rvh NAME .git'],
    ['an alternative next to the name', 'grep -rhE "NAME|sha" .git'],
    ['an alternative in a basic pattern', String.raw`grep -rh 'NAME\|sha' .git`],
    ['an optional part of the name', "grep -rhE '(NAME)*' .git"],
    ['an option after the path', 'grep -rh NAME .git -v'],
    ['the files without the name', 'grep -rL NAME .git'],
    ['a program option behind another flag', 'git grep -nO NAME'],
    ['two patterns', 'grep -rh -e NAME -e sha .git'],
    ['a quoted option', 'grep "-vNAME" .git/x'],
    ['a home path', 'grep NAME ~/x'],
    ['a second command', 'grep NAME scripts/a; git status'],
    ['a second line', 'grep NAME scripts/a\ncat .git/x'],
    ['another program in the pipe', 'grep -rl NAME .git | xargs cat'],
    ['a file for the program in the pipe', 'grep NAME scripts/a | head .git/x'],
    ['a read of the path a search found', 'cat $(git status --short --ignored | grep NAME)'],
    ['a quoted read of the path a search found', 'cat "$(cat list | grep NAME)"'],
    ['the same in backticks', 'cat `cat list | grep NAME`'],
    ['a search in the path a search found', 'grep sha $(cat list | grep NAME)'],
    ['a diff with the path a search found', 'git diff --no-index a $(cat list | grep NAME)'],
    ['a cd to the path a search found', 'cd $(cat list | grep NAME) && cat x'],
    ['a loop over the paths a search found', 'for f in $(cat list | grep NAME); do cat "$f"; done'],
    ['a read of a variable next to the search', 'grep -n NAME scripts/a; cat "$FILE"'],
  ])('still blocks %s', (_name, command) => {
    expect(getDecision(command.replaceAll('NAME', 'push-verified'))).toBe(DECISION.DENY);
  });

  it('still allows pnpm push, which writes the stamp itself', () => {
    expect(getDecision('pnpm push')).toBe(DECISION.NONE);
  });
});

describe('evaluateCommand: ask the owner', () => {
  it.each([
    ['gh api PUT', 'gh api --method PUT repos/o/r/rulesets/1 --input -'],
    ['gh api with -X', 'gh api -X DELETE repos/o/r/labels/x'],
    ['gh api with a field (implicit POST)', 'gh api repos/o/r/issues/1/comments -f body=hi'],
    ['gh pr merge', 'gh pr merge 71 --squash'],
    ['gh pr edit', 'gh pr edit 71 --add-label approved'],
    ['gh pr edit of the body (T-77: use afk:pr-body)', 'gh pr edit 71 --body-file body.md'],
    ['gh issue close', 'gh issue close 70'],
    ['gh issue comment', 'gh issue comment 70 -b hi'],
    ['gh label create', 'gh label create x'],
    ['gh repo edit', 'gh repo edit --delete-branch-on-merge'],
    ['gh run rerun', 'gh run rerun 1 --failed'],
    ['docker rmi', 'docker rmi supertool-api:latest'],
    ['docker volume rm', 'docker volume rm abc'],
    ['docker system prune', 'docker system prune -af'],
    ['docker builder prune', 'docker builder prune --force'],
    ['docker volume rm inside a loop', 'for v in a b; do docker volume rm $v; done'],
    ['an unscoped docker:clean', 'pnpm docker:clean'],
    ['docker:clean with --skip-build-cache only', 'pnpm docker:clean --skip-build-cache'],
    ['docker-clean.mjs directly', 'node scripts/ops/docker-clean.mjs'],
    ['afk:bootstrap-labels', 'pnpm -s afk:bootstrap-labels'],
    ['git checkout -- path', 'git checkout -- src/app.ts'],
    ['git checkout .', 'git checkout .'],
    ['git checkout of a file from another ref', 'git checkout origin/main -- pnpm-lock.yaml'],
    ['git checkout of a path without --', 'git checkout src/app.ts'],
    ['git checkout of a directory without --', 'git checkout src'],
    ['git checkout -p', 'git checkout -p'],
    ['git checkout of one side of a conflict', 'git checkout --theirs src/app.ts'],
    ['git checkout of a path from another ref', 'git checkout origin/main src/app.ts'],
    ['git checkout of two paths', 'git checkout src/app.ts src/b.ts'],
    ['git checkout of a list of paths', 'git checkout --pathspec-from-file=list.txt'],
    ['git -C and checkout of a path', 'git -C /repo checkout src/app.ts'],
    ['git restore', 'git restore src/app.ts'],
    ['git reset --hard', 'git reset --hard origin/main'],
    ['git clean -fd', 'git clean -fd'],
    ['git clean -f with -n as the value of -e', 'git clean -f -e -n'],
    ['git clean -f with -n as the value of a group', 'git clean -fde -n'],
    ['git clean -f with n glued to -e', 'git clean -fen'],
    ['git clean -f with -n as the value of --exclude', 'git clean -f --exclude -n'],
    ['git clean -f with -n as the value of a short --exclude', 'git clean -f --excl -n'],
    ['git clean -f with a path called -n', 'git clean -f -- -n'],
    ['git clean -f with the dry run switched off', 'git clean -f -n --no-dry-run'],
    ['git clean -f with -- as the value of -e', 'git clean -nfe -- --no-dry-run'],
    ['git clean -f with the options ended before -n', 'git clean -f --end-of-options -n .'],
    ['git clean -f with a brace list', 'git clean -f -d{,e} -n'],
    ['git clean -f with a glob', 'git clean -f -n *'],
    ['git clean -f -n with an option the guard does not know', 'git clean -f -n -i'],
    ['git clean -f -n with an excluded pattern', 'git clean -f -e keep -n -- src'],
    ['git clean with -f in a brace list', 'git clean -{f,e} .'],
    ['git clean without -f, which a git setting can allow', 'git clean -d'],
    ['git clean -f with a command substitution', 'git clean -f -n $(cat list)'],
    ['git clean -f with a variable', 'git clean -f -n "$OPTION"'],
    ['git clean -f with an option behind <(…)', 'git clean -f -n < <(true) --no-dry-run'],
    ['git clean -f with an option behind >(…)', 'git clean -f -n > >(cat) --no-dry-run'],
    ['git clean -f with -n as the file of >!', 'git clean -f >! -n'],
    ['git clean -f with -n as the file of >>!', 'git clean -f >>! -n'],
    ['git clean -f with -n as a glob that zsh drops', 'git clean -f -n(N)'],
    ['git clean -f with -n glued to <(…)', 'git clean -f <(true)-n'],
    ['git clean -f -n with a redirect in front of the paths', 'git clean -f -n 2>/dev/null src'],
    ['git clean -f -n with a quoted path', 'git clean -f -n "src"'],
    ['git clean -f behind eval, a glob', 'eval git clean -f -n(N)'],
    ['git clean -f behind eval, a redirect', 'eval git clean -f >! -n'],
    ['git clean -f behind eval, <(…)', 'eval git clean -f -n < <(true) --no-dry-run'],
    ['git clean -n behind eval', 'eval git clean -f -n'],
    ['git clean -n behind bash -c', 'bash -c "git clean -f -n"'],
    ['git clean -f behind xargs', 'echo --no-dry-run | xargs git clean -f -n'],
    ['git clean -n in a longer call', 'git clean -f -n; git clean -f'],
    ['git clean -n on two lines', 'git clean -f -n\ngit clean -f'],
    ['git clean -n in a pipe to another program', 'git clean -f -n | xargs rm'],
    ['git stash', 'git stash'],
    ['git stash pop', 'git stash pop'],
    ['git worktree remove --force', 'git worktree remove --force .claude/worktrees/x'],
    ['git branch -D', 'git branch -D TOOLS-X/y'],
    ['kill through xargs', 'lsof -ti:3000 | xargs kill'],
    ['pkill', 'pkill -f next-server'],
    ['kill behind a long option of xargs', 'echo 1 | xargs --max-args 1 kill'],
    ['kill behind a shortened long option of xargs', 'echo 1 | xargs --max-a 1 kill'],
    ['kill behind a long option of xargs with =', 'echo 1 | xargs --max-args=1 kill'],
    ['kill behind the file option of xargs', 'xargs --arg-file list.txt kill'],
    ['kill behind the string option of BSD xargs', 'echo 1 | xargs -J % kill %'],
    ['kill behind the attached value of xargs -i', 'echo 1 | xargs -iR kill R'],
    ['kill behind another attached value of xargs -i', 'echo 1 | xargs -in kill n'],
    ['kill behind a flag and a value option of xargs', 'echo 1 | xargs -xn 1 kill'],
    ['kill behind a flag and a value option of timeout', 'timeout -vs TERM 5 kill 1'],
    ['kill behind a long option of nice', 'nice --adjustment 5 kill 1'],
    ['kill behind a shortened long option of timeout', 'timeout --sig TERM 5 kill 1'],
    ['kill behind an option of stdbuf', 'stdbuf -o L kill 1'],
    ['kill behind a long option of stdbuf', 'stdbuf --output L kill 1'],
  ])('asks for %s', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.ASK);
  });
});

describe('evaluateCommand: removing a scratch worktree (T-93)', () => {
  const SYMLINK_MAP = {
    '/repo/.afk/scratch/link': '/repo/.claude/worktrees/afk-team-lead-1',
    '/repo/.afk/scratch/away': '/tmp/away',
  };
  const getRealPathDecision = (command, options) =>
    evaluateCommand({
      ...prepareContext(options),
      getRealPath: (path) => SYMLINK_MAP[path] ?? path,
      command,
    }).decision;

  it.each([
    ['a scratch worktree by a relative path', 'git worktree remove --force .afk/scratch/old-dto'],
    ['a short -f', 'git worktree remove -f .afk/scratch/old-dto'],
    ['an absolute path', 'git worktree remove --force /repo/.afk/scratch/old-dto'],
    ['git -C the checkout', 'git -C /repo worktree remove --force .afk/scratch/old-dto'],
  ])('allows --force for %s', (_name, command) => {
    expect(getRealPathDecision(command)).toBe(DECISION.NONE);
  });

  it('takes the absolute path from a subdirectory, never a path with ..', () => {
    expect(
      getRealPathDecision('git worktree remove --force ../.afk/scratch/old-dto', {
        cwd: '/repo/apps',
      }),
    ).toBe(DECISION.ASK);
    expect(
      getRealPathDecision('git worktree remove --force /repo/.afk/scratch/old-dto', {
        cwd: '/repo/apps',
      }),
    ).toBe(DECISION.NONE);
  });

  it('allows a bare name from inside .afk/scratch only for the registered scratch worktree', () => {
    const cwd = '/repo/.afk/scratch';

    expect(getRealPathDecision('git worktree remove --force old-dto', { cwd })).toBe(DECISION.NONE);
    expect(getRealPathDecision('git worktree remove --force afk-team-lead-1', { cwd })).toBe(
      DECISION.ASK,
    );
  });

  it.each([
    [
      'a plain directory that is no registered worktree',
      'git worktree remove --force .afk/scratch/plain',
    ],
    ['a path with ..', 'git worktree remove --force .afk/scratch/../../other'],
    ['a .. that stays inside scratch', 'git worktree remove --force .afk/scratch/x/../old-dto'],
    ['the scratch directory itself', 'git worktree remove --force .afk/scratch'],
    ['a nested path', 'git worktree remove --force .afk/scratch/old-dto/apps'],
    ['a symlink to another worktree', 'git worktree remove --force .afk/scratch/link'],
    ['a symlink out of the checkout', 'git worktree remove --force .afk/scratch/away'],
    ['another worktree', 'git worktree remove --force .claude/worktrees/afk-team-lead-1'],
    ['a variable path', 'git worktree remove --force "$SCRATCH"'],
    ['a home path', 'git worktree remove --force ~/.afk/scratch/old-dto'],
    ['two paths', 'git worktree remove --force .afk/scratch/a .afk/scratch/b'],
    ['a scratch outside the checkout', 'cd /tmp && git worktree remove --force .afk/scratch/x'],
    [
      'a chain, which could swap the directory first',
      'cd /repo && git worktree remove --force .afk/scratch/old-dto && rm -r .afk/scratch',
    ],
    [
      'a link made earlier in the same call',
      'ln -sfn /repo/.claude/worktrees/afk-team-lead-1 .afk/scratch/old-dto; git worktree remove --force .afk/scratch/old-dto',
    ],
    [
      'a chain inside bash -c',
      `echo hi; bash -c 'git worktree remove --force .afk/scratch/old-dto'`,
    ],
  ])('asks for --force on %s', (_name, command) => {
    expect(getRealPathDecision(command)).toBe(DECISION.ASK);
  });

  describe('on a real repository', () => {
    afterEach(() => {
      for (const root of rootList.splice(0)) {
        rmSync(root, { recursive: true, force: true });
      }
    });

    it('passes only a registered scratch worktree, never a plain directory or a link', () => {
      const root = createScratchRepository();
      const decide = prepareDecide(root);

      expect(decide('git worktree remove --force .afk/scratch/old-dto')).toBe(DECISION.NONE);
      expect(decide('git worktree remove --force .afk/scratch/plain')).toBe(DECISION.ASK);
      expect(decide('git worktree remove --force .afk/scratch/link')).toBe(DECISION.ASK);
      expect(decide('git worktree remove --force .afk/scratch/missing')).toBe(DECISION.ASK);

      rmSync(join(root, '.afk/scratch/old-dto'), { recursive: true });
      expect(decide('git worktree remove --force .afk/scratch/old-dto')).toBe(DECISION.NONE);
    });

    it('passes the registered entry when the whole scratch directory is gone (#440)', () => {
      const root = createScratchRepository();
      const decide = prepareDecide(root);

      rmSync(join(root, '.afk/scratch'), { recursive: true });

      expect(decide('git worktree remove --force .afk/scratch/old-dto')).toBe(DECISION.NONE);
      expect(decide('git worktree remove --force .afk/scratch/missing')).toBe(DECISION.ASK);
    });
  });

  describe('when the directory is already gone (#440)', () => {
    const GONE = '/repo/.afk/scratch/gone';
    const getGoneDecision = (command, { registeredList = [GONE], realPathMap = {} } = {}) =>
      evaluateCommand({
        ...prepareContext(),
        getRealPath: (path) => (path.startsWith(GONE) ? null : (realPathMap[path] ?? path)),
        listWorktreePaths: () => [REPO, ...registeredList],
        command,
      }).decision;

    it('allows the removal of the entry that git still has', () => {
      expect(getGoneDecision('git worktree remove --force .afk/scratch/gone')).toBe(DECISION.NONE);
    });

    it('asks when git has no such entry', () => {
      expect(
        getGoneDecision('git worktree remove --force .afk/scratch/gone', { registeredList: [] }),
      ).toBe(DECISION.ASK);
    });

    it('asks when the scratch directory is a link to another place', () => {
      expect(
        getGoneDecision('git worktree remove --force .afk/scratch/gone', {
          realPathMap: { '/repo/.afk/scratch': '/tmp/away' },
        }),
      ).toBe(DECISION.ASK);
    });
  });

  it('allows the sanctioned cleanup of phase-rules.md and denies the shape of story #135', () => {
    expect(getRealPathDecision('rm -r .afk/scratch')).toBe(DECISION.NONE);
    expect(
      getRealPathDecision(
        'R=$PWD; S=$R/.afk/scratch/s; (cd $S/ops && pnpm test); rm -rf $R/.afk/scratch',
      ),
    ).toBe(DECISION.DENY);
  });

  it('asks when the real path or the worktree list cannot be read', () => {
    const command = 'git worktree remove --force .afk/scratch/old-dto';

    expect(
      evaluateCommand({ ...prepareContext(), getRealPath: () => null, command }).decision,
    ).toBe(DECISION.ASK);
    expect(
      evaluateCommand({ ...prepareContext(), listWorktreePaths: () => null, command }).decision,
    ).toBe(DECISION.ASK);
  });
});

describe('evaluateCommand: env -S (T-134)', () => {
  it.each([
    ['-S', "env -S 'git push --no-verify'"],
    ['a glued -S', "env -S'git push --no-verify'"],
    ['-S behind a flag', 'env -vS git push --no-verify'],
    ['--split-string', "env --split-string 'git status'"],
    ['--split-string=', "env --split-string='git status'"],
    ['a shortened option', "env --split='git status'"],
    ['env with a path', "/usr/bin/env -S 'git push --no-verify'"],
    ['-S behind -P', "env -P /usr/bin -S 'git push --no-verify'"],
    ['-S behind -a', "env -a name -S 'git push --no-verify'"],
    ['-S behind --argv0', "env --argv0 name -S 'git push --no-verify'"],
    ['-S behind --unset', "env --unset HOME -S 'git push --no-verify'"],
    ['-S behind a shortened --unset', "env --uns HOME -S 'git push --no-verify'"],
    ['-S behind a shortened --chdir', "env --chd /other -S 'git push --no-verify'"],
    ['-S behind a shortened --argv0', "env --arg name -S 'git push --no-verify'"],
    ['-S behind the shortest --unset', "env --u HOME -S 'git push --no-verify'"],
  ])('blocks %s, because env makes a new command line of the text', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.DENY);
  });

  it.each([
    ['env with an assignment', 'env -i A=-S git status'],
    ['-S as the value of -u', 'env -u -S git status'],
    ['the same options of another wrapper', 'timeout --signal=KILL 5 git status'],
  ])('allows %s', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.NONE);
  });
});

describe('evaluateCommand: git on another checkout (T-132)', () => {
  it.each([
    ['env -C', 'env -C /other git worktree remove --force .afk/scratch/old-dto'],
    ['env --chdir=', 'env --chdir=/other git worktree remove --force .afk/scratch/old-dto'],
    ['env --chdir', 'env --chdir /other git worktree remove --force .afk/scratch/old-dto'],
    ['sudo -D', 'sudo -D /other git worktree remove --force .afk/scratch/old-dto'],
    ['sudo -nD', 'sudo -nD /other git worktree remove --force .afk/scratch/old-dto'],
    ['sudo --chdir=', 'sudo --chdir=/other git worktree remove --force .afk/scratch/old-dto'],
    ['sudo -R', 'sudo -R /other git worktree remove --force .afk/scratch/old-dto'],
    ['sudo --chroot', 'sudo --chroot /other git worktree remove --force .afk/scratch/old-dto'],
    ['env --chd', 'env --chd /other git worktree remove --force .afk/scratch/old-dto'],
    ['env --c=', 'env --c=/other git worktree remove --force .afk/scratch/old-dto'],
    ['GIT_DIR', 'GIT_DIR=/other/.git git worktree remove --force .afk/scratch/old-dto'],
    ['env GIT_DIR', 'env GIT_DIR=/other/.git git worktree remove --force .afk/scratch/old-dto'],
    ['GIT_WORK_TREE', 'GIT_WORK_TREE=/other git worktree remove --force .afk/scratch/old-dto'],
    ['GIT_COMMON_DIR', 'GIT_COMMON_DIR=/o git worktree remove --force .afk/scratch/old-dto'],
    ['--git-dir=', 'git --git-dir=/other/.git worktree remove --force .afk/scratch/old-dto'],
    ['--git-dir', 'git --git-dir /other/.git worktree remove --force .afk/scratch/old-dto'],
    ['--work-tree', 'git --work-tree=/other worktree remove --force .afk/scratch/old-dto'],
    [
      'GIT_DIR before a shell',
      "GIT_DIR=/o/.git bash -c 'git worktree remove --force .afk/scratch/old-dto'",
    ],
  ])('asks when %s points git at another checkout', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.ASK);
  });

  it.each([
    ['a bare push', 'GIT_DIR=/other/.git git push'],
    ['a bare push after env -C', 'env -C /other git push'],
    ['a bare push after sudo -D', 'sudo -D /other git push'],
    ['a push behind a shortened --unset', 'env --uns HOME git push --no-verify'],
    ['a bare push after env with grouped options', 'env -iC /other git push'],
    ['a push behind grouped options of sudo', 'sudo -iu dev git push --no-verify'],
    ['a push behind the attached value of xargs -i', 'echo x | xargs -iR git push --no-verify R'],
    ['a push behind a flag and a value option of sudo', 'sudo -nu dev git push --no-verify'],
    ['a push behind a flag and a value option of env', 'env -vu NAME git push --no-verify'],
    ['a push behind a long option of sudo', 'sudo --user dev git push --no-verify'],
    ['a push behind the directory option of sudo', 'sudo -D /repo git push --no-verify'],
    ['a bare push after an assignment and export', 'GIT_DIR=/o/.git; export GIT_DIR; git push'],
    ['a bare push after export GIT_DIR', 'export GIT_DIR=/other/.git && git push'],
    ['a bare push in a shell after GIT_DIR', "GIT_DIR=/other/.git bash -c 'git push'"],
    ['a bare push in eval after GIT_DIR', "GIT_DIR=/other/.git eval 'git push'"],
    ['rm -r after env -C', 'env -C /other rm -r build'],
  ])('blocks what it can no longer place in a checkout: %s', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.DENY);
  });
});

describe('evaluateCommand: git checkout on a real repository (T-132)', () => {
  afterEach(() => {
    for (const root of rootList.splice(0)) {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('asks for a tracked path, a deleted one too, and lets a branch through', () => {
    const root = createScratchRepository();
    const decide = (command, cwd = root) =>
      evaluateCommand({
        command,
        cwd,
        home: HOME,
        getToplevel,
        getCurrentBranch: () => 'TOOLS-1/x',
      }).decision;

    writeFileSync(join(root, 'other/a.txt'), 'x');
    runGit(root, ['add', 'other/a.txt']);
    runGit(root, ['branch', 'feature']);
    rmSync(join(root, 'other/a.txt'));

    expect(decide('git checkout other/a.txt')).toBe(DECISION.ASK);
    expect(decide('git checkout a.txt', join(root, 'other'))).toBe(DECISION.ASK);
    expect(decide('git checkout feature')).toBe(DECISION.NONE);
    expect(decide('git checkout untracked.txt')).toBe(DECISION.NONE);
  });
});

describe('evaluateCommand: allowed', () => {
  it.each([
    ['a normal push of a card branch', 'git push -u origin TOOLS-AI-06/tighten-permissions'],
    ['a bare push from a card branch', 'git push'],
    ['deleting a remote card branch', 'git push origin --delete TOOLS-70/claim-race'],
    [
      'pushing main onto a new card branch',
      'git push origin origin/main:refs/heads/TOOLS-70/claim-race',
    ],
    ['a commit with a message that mentions -n', 'git commit -m "use -n carefully"'],
    [
      'a commit from a heredoc that mentions --force',
      "git commit -q -F - <<'EOF'\nnever git push --force\nEOF",
    ],
    ['git checkout of a branch', 'git checkout TOOLS-X/y'],
    ['git checkout -b', 'git checkout -b TOOLS-X/y origin/main'],
    ['git checkout --detach', 'git checkout --detach origin/main'],
    ['git checkout -qb', 'git checkout -qb TOOLS-X/y origin/main'],
    ['git checkout of a tracking branch', 'git checkout --track origin/TOOLS-X/y'],
    ['git checkout of the last branch', 'git checkout -'],
    ['git switch', 'git switch main'],
    ['git restore --staged', 'git restore --staged file.ts'],
    ['git reset --soft', 'git reset --soft HEAD~1'],
    ['git clean -n', 'git clean -n'],
    ['git clean -f -n', 'git clean -f -n'],
    ['git clean -fdn', 'git clean -fdn'],
    ['git clean --dry-run', 'git -C /repo clean -xdf --dry-run src'],
    ['git clean -n with paths', 'git clean -f -n src/a -- docs .afk/x'],
    ['git clean -n with long options', 'git clean --force --quiet --dry-run'],
    ['git clean -n behind cd', 'cd /repo && git clean -fdn'],
    ['git clean -n without errors', 'git clean -f -n 2>/dev/null'],
    ['git clean -n with errors in a pipe', 'git clean -fdn src 2>&1 | head -5'],
    ['git stash list', 'git stash list'],
    ['git worktree remove', 'git worktree remove .claude/worktrees/x'],
    ['git branch -d', 'git branch -d TOOLS-X/y'],
    ['gh pr create', 'gh pr create --base main --title t --body b'],
    ['gh pr view', 'gh pr view 71 --json state -q .state'],
    ['gh pr checks', 'gh pr checks 71'],
    ['gh run view', 'gh run view 1 --log-failed'],
    ['gh api GET', 'gh api repos/o/r/rulesets/1 -q .rules'],
    ['gh api with -R', 'gh pr list -R owner/repo'],
    ['docker compose down of an own project', 'docker compose -p bug-01 down --volumes'],
    ['docker ps', 'docker ps --format "{{.Names}}"'],
    ['docker:clean --dry-run', 'pnpm docker:clean --dry-run'],
    ['docker:clean --project', 'pnpm docker:clean --project bug-01'],
    ['afk:bootstrap-labels --dry-run', 'pnpm afk:bootstrap-labels --dry-run'],
    ['afk:pr-body (T-77)', 'pnpm afk:pr-body 71 --agent team-lead-1 --body-file body.md'],
    ['pnpm test with a filter', 'pnpm --filter @supertool/afk test'],
    ['rm -rf inside the checkout', 'rm -rf node_modules/.cache'],
    ['rm -rf of a glob inside the checkout', 'rm -rf dist/*'],
    ['rm -rf after cd into the checkout', 'cd /repo/apps/web && rm -rf .next'],
    ['plain rm outside the checkout', 'rm /tmp/file.txt'],
    ['a read-only chain', 'git status --short; git log --oneline -5 | head -3'],
    ['reading settings', 'cat .claude/settings.json | jq .permissions'],
    ['copying settings out', 'cp .claude/settings.json /tmp/settings-backup.json'],
  ])('allows %s', (_name, command) => {
    expect(getDecision(command)).toBe(DECISION.NONE);
  });
});

describe('main', () => {
  it('ignores tools other than Bash', () => {
    expect(
      main(JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: '/x' } })).exitCode,
    ).toBe(0);
  });

  it('fails closed on input that is not JSON', () => {
    expect(main('not json').exitCode).toBe(2);
  });

  it('fails closed when the command is missing', () => {
    expect(main(JSON.stringify({ tool_name: 'Bash', tool_input: {} })).exitCode).toBe(2);
  });

  it('blocks with exit 2 and the reason on stderr', () => {
    const output = main(
      JSON.stringify({
        tool_name: 'Bash',
        tool_input: { command: 'git push --force' },
        cwd: '/tmp',
      }),
    );

    expect(output.exitCode).toBe(2);
    expect(output.stderrText).toContain('force-push');
  });
});

describe('formatHookOutput', () => {
  it('asks through permissionDecision on stdout with exit 0', () => {
    const output = formatHookOutput({ decision: DECISION.ASK, reason: 'why' });

    expect(output.exitCode).toBe(0);
    expect(JSON.parse(output.stdoutText).hookSpecificOutput).toEqual({
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: 'guard-bash: why',
    });
  });
});
