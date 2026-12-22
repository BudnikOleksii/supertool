import { execFileSync } from 'node:child_process';
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { EMPTY_LENGTH } from './changed-areas.mjs';

export const STAMP_FILE_NAME = 'supertool-push-verified.json';
export const STAMP_MAX_AGE_MS = 1_800_000;

const SHA_PATTERN = /^[0-9a-f]{40,64}$/u;
const BRANCH_REF_PREFIX = 'refs/heads/';
const ERROR_CODE_MISSING = 'ENOENT';

export const getStampPath = (workingDir = cwd()) => {
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: workingDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

  return join(gitDir, STAMP_FILE_NAME);
};

const checkIsStamp = (stamp) =>
  typeof stamp?.sha === 'string' &&
  SHA_PATTERN.test(stamp.sha) &&
  typeof stamp.branch === 'string' &&
  stamp.branch !== '' &&
  Number.isFinite(Date.parse(stamp.verifiedAt));

export const readStamp = (stampPath, readFile = readFileSync) => {
  try {
    const stamp = JSON.parse(readFile(stampPath, 'utf8'));

    return checkIsStamp(stamp) ? stamp : undefined;
  } catch {
    return undefined;
  }
};

export const writeVerifiedStamp = ({
  stampPath,
  sha,
  branch,
  now = Date.now,
  writeFile = writeFileSync,
}) => {
  const stamp = { sha, branch, verifiedAt: new Date(now()).toISOString() };

  if (!checkIsStamp(stamp)) {
    throw new Error(`push stamp: "${sha}" on "${branch}" is not a commit SHA on a branch`);
  }

  writeFile(stampPath, `${JSON.stringify(stamp)}\n`);
};

export const removeStamp = (stampPath, removeFile = unlinkSync) => {
  try {
    removeFile(stampPath);
  } catch (error) {
    if (error.code !== ERROR_CODE_MISSING) {
      throw error;
    }
  }
};

export const checkIsFreshStamp = ({ stamp, sha, branch, now = Date.now }) => {
  if (stamp === undefined || stamp.sha !== sha || stamp.branch !== branch) {
    return false;
  }

  const age = now() - Date.parse(stamp.verifiedAt);

  return age >= EMPTY_LENGTH && age <= STAMP_MAX_AGE_MS;
};

export const checkIsVerifiedPush = ({ pushedRefList, stamp, now = Date.now }) =>
  stamp !== undefined &&
  pushedRefList.length > EMPTY_LENGTH &&
  pushedRefList.every(
    ({ localSha, localRef, remoteRef }) =>
      localRef === `${BRANCH_REF_PREFIX}${stamp.branch}` &&
      remoteRef === `${BRANCH_REF_PREFIX}${stamp.branch}` &&
      checkIsFreshStamp({ stamp, sha: localSha, branch: stamp.branch, now }),
  );
