import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  checkIsFreshStamp,
  checkIsVerifiedPush,
  readStamp,
  removeStamp,
  STAMP_FILE_NAME,
  STAMP_MAX_AGE_MS,
  writeVerifiedStamp,
} from './push-stamp.mjs';

const VERIFIED_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const BRANCH = 'TOOLS-X/branch';
const BRANCH_REF = `refs/heads/${BRANCH}`;
const FIXED_NOW = Date.UTC(2026, 11, 21);
const ONE_MS = 1;

const now = () => FIXED_NOW;

const prepareRef = (override = {}) => ({
  localRef: BRANCH_REF,
  localSha: VERIFIED_SHA,
  remoteRef: BRANCH_REF,
  ...override,
});

const createdDirList = [];

const prepareStampPath = () => {
  const dir = mkdtempSync(join(tmpdir(), 'push-stamp-'));
  createdDirList.push(dir);

  return join(dir, STAMP_FILE_NAME);
};

const prepareStamp = (override = {}) => ({
  sha: VERIFIED_SHA,
  branch: BRANCH,
  verifiedAt: new Date(FIXED_NOW).toISOString(),
  ...override,
});

afterEach(() => {
  createdDirList.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe('the verified-SHA stamp', () => {
  it('reads back the SHA, the branch and the time it wrote', () => {
    const stampPath = prepareStampPath();
    writeVerifiedStamp({ stampPath, sha: VERIFIED_SHA, branch: BRANCH, now: () => FIXED_NOW });

    expect(readStamp(stampPath)).toEqual(prepareStamp());
    expect(JSON.parse(readFileSync(stampPath, 'utf8')).verifiedAt).toBe('2026-12-21T00:00:00.000Z');
  });

  it('reads nothing from a missing, broken or incomplete stamp', () => {
    expect(readStamp(prepareStampPath())).toBeUndefined();
    expect(readStamp('stamp', () => 'not json')).toBeUndefined();
    expect(readStamp('stamp', () => JSON.stringify({ sha: VERIFIED_SHA }))).toBeUndefined();
    expect(readStamp('stamp', () => JSON.stringify(prepareStamp({ sha: 'HEAD' })))).toBeUndefined();
    expect(
      readStamp('stamp', () => JSON.stringify(prepareStamp({ verifiedAt: 'yesterday' }))),
    ).toBeUndefined();
  });

  it('refuses to stamp anything but a commit SHA on a branch', () => {
    expect(() =>
      writeVerifiedStamp({ stampPath: 'stamp', sha: 'HEAD', branch: BRANCH, writeFile: () => {} }),
    ).toThrow(/not a commit SHA/u);
    expect(() =>
      writeVerifiedStamp({
        stampPath: 'stamp',
        sha: VERIFIED_SHA,
        branch: '',
        writeFile: () => {},
      }),
    ).toThrow(/not a commit SHA/u);
  });

  it('removes the stamp, and a missing stamp is fine', () => {
    const stampPath = prepareStampPath();
    writeVerifiedStamp({ stampPath, sha: VERIFIED_SHA, branch: BRANCH });
    removeStamp(stampPath);
    removeStamp(stampPath);

    expect(existsSync(stampPath)).toBe(false);
  });
});

describe('checkIsFreshStamp', () => {
  it('accepts the same SHA and branch within the age limit', () => {
    expect(
      checkIsFreshStamp({ stamp: prepareStamp(), sha: VERIFIED_SHA, branch: BRANCH, now }),
    ).toBe(true);
    expect(
      checkIsFreshStamp({
        stamp: prepareStamp(),
        sha: VERIFIED_SHA,
        branch: BRANCH,
        now: () => FIXED_NOW + STAMP_MAX_AGE_MS,
      }),
    ).toBe(true);
  });

  it('rejects another SHA, another branch, an old or a future stamp', () => {
    const stamp = prepareStamp();

    expect(checkIsFreshStamp({ stamp, sha: OTHER_SHA, branch: BRANCH, now })).toBe(false);
    expect(checkIsFreshStamp({ stamp, sha: VERIFIED_SHA, branch: 'TOOLS-Y/b', now })).toBe(false);
    expect(
      checkIsFreshStamp({
        stamp,
        sha: VERIFIED_SHA,
        branch: BRANCH,
        now: () => FIXED_NOW + STAMP_MAX_AGE_MS + ONE_MS,
      }),
    ).toBe(false);
    expect(
      checkIsFreshStamp({
        stamp,
        sha: VERIFIED_SHA,
        branch: BRANCH,
        now: () => FIXED_NOW - ONE_MS,
      }),
    ).toBe(false);
    expect(checkIsFreshStamp({ stamp: undefined, sha: VERIFIED_SHA, branch: BRANCH, now })).toBe(
      false,
    );
  });
});

describe('checkIsVerifiedPush', () => {
  it('accepts a push of the stamped branch at the stamped SHA', () => {
    expect(checkIsVerifiedPush({ pushedRefList: [prepareRef()], stamp: prepareStamp(), now })).toBe(
      true,
    );
  });

  it('rejects another SHA, another local or remote branch, or one differing ref of several', () => {
    const stamp = prepareStamp();

    expect(
      checkIsVerifiedPush({ pushedRefList: [prepareRef({ localSha: OTHER_SHA })], stamp, now }),
    ).toBe(false);
    expect(
      checkIsVerifiedPush({
        pushedRefList: [prepareRef({ localRef: 'refs/heads/x' })],
        stamp,
        now,
      }),
    ).toBe(false);
    expect(
      checkIsVerifiedPush({
        pushedRefList: [prepareRef({ remoteRef: 'refs/heads/x' })],
        stamp,
        now,
      }),
    ).toBe(false);
    expect(
      checkIsVerifiedPush({
        pushedRefList: [prepareRef(), prepareRef({ localSha: OTHER_SHA })],
        stamp,
        now,
      }),
    ).toBe(false);
  });

  it('rejects when there is no stamp or nothing is pushed', () => {
    expect(checkIsVerifiedPush({ pushedRefList: [prepareRef()], stamp: undefined, now })).toBe(
      false,
    );
    expect(checkIsVerifiedPush({ pushedRefList: [], stamp: prepareStamp(), now })).toBe(false);
  });
});
