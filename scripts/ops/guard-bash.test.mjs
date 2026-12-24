import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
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
});

const getDecision = (command, options) =>
  evaluateCommand({ ...prepareContext(options), command }).decision;

const rootList = [];

const runGit = (root, argList) =>
  execFileSync('git', ['-C', root, ...argList], { stdio: 'ignore' });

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
    ['git restore', 'git restore src/app.ts'],
    ['git reset --hard', 'git reset --hard origin/main'],
    ['git clean -fd', 'git clean -fd'],
    ['git stash', 'git stash'],
    ['git stash pop', 'git stash pop'],
    ['git worktree remove --force', 'git worktree remove --force .claude/worktrees/x'],
    ['git branch -D', 'git branch -D TOOLS-X/y'],
    ['kill through xargs', 'lsof -ti:3000 | xargs kill'],
    ['pkill', 'pkill -f next-server'],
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
      const decide = (command) =>
        evaluateCommand({
          command,
          cwd: root,
          home: HOME,
          getToplevel,
          getCurrentBranch: () => 'TOOLS-1/x',
        }).decision;

      expect(decide('git worktree remove --force .afk/scratch/old-dto')).toBe(DECISION.NONE);
      expect(decide('git worktree remove --force .afk/scratch/plain')).toBe(DECISION.ASK);
      expect(decide('git worktree remove --force .afk/scratch/link')).toBe(DECISION.ASK);
      expect(decide('git worktree remove --force .afk/scratch/missing')).toBe(DECISION.ASK);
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
    ['git switch', 'git switch main'],
    ['git restore --staged', 'git restore --staged file.ts'],
    ['git reset --soft', 'git reset --soft HEAD~1'],
    ['git clean -n', 'git clean -n'],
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
