import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { EMPTY_LENGTH } from './changed-areas.mjs';

export const STAMP_FILE_NAME = 'supertool-push-verified.json';

const SHA_PATTERN = /^[0-9a-f]{40,64}$/u;

export const getStampPath = (workingDir = cwd()) => {
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: workingDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

  return join(gitDir, STAMP_FILE_NAME);
};

export const readVerifiedSha = (stampPath, readFile = readFileSync) => {
  try {
    const { sha } = JSON.parse(readFile(stampPath, 'utf8'));

    return typeof sha === 'string' && SHA_PATTERN.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
};

export const writeVerifiedStamp = ({
  stampPath,
  sha,
  now = Date.now,
  writeFile = writeFileSync,
}) => {
  if (!SHA_PATTERN.test(sha)) {
    throw new Error(`push stamp: "${sha}" is not a commit SHA`);
  }

  const stamp = { sha, verifiedAt: new Date(now()).toISOString() };
  writeFile(stampPath, `${JSON.stringify(stamp)}\n`);
};

export const checkIsVerifiedPush = ({ pushedRefList, verifiedSha }) =>
  verifiedSha !== undefined &&
  pushedRefList.length > EMPTY_LENGTH &&
  pushedRefList.every(({ localSha }) => localSha === verifiedSha);
