import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  checkIsVerifiedPush,
  readVerifiedSha,
  STAMP_FILE_NAME,
  writeVerifiedStamp,
} from './push-stamp.mjs';

const VERIFIED_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const FIXED_NOW = Date.UTC(2026, 11, 21);

const createdDirList = [];

const prepareStampPath = () => {
  const dir = mkdtempSync(join(tmpdir(), 'push-stamp-'));
  createdDirList.push(dir);

  return join(dir, STAMP_FILE_NAME);
};

afterEach(() => {
  createdDirList.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }));
});

describe('the verified-SHA stamp', () => {
  it('reads back the SHA it wrote, with the time of the verification', () => {
    const stampPath = prepareStampPath();
    writeVerifiedStamp({ stampPath, sha: VERIFIED_SHA, now: () => FIXED_NOW });

    expect(readVerifiedSha(stampPath)).toBe(VERIFIED_SHA);
    expect(JSON.parse(readFileSync(stampPath, 'utf8'))).toEqual({
      sha: VERIFIED_SHA,
      verifiedAt: '2026-12-21T00:00:00.000Z',
    });
  });

  it('reads no SHA from a missing, broken or foreign stamp', () => {
    expect(readVerifiedSha(prepareStampPath())).toBeUndefined();
    expect(readVerifiedSha('stamp', () => 'not json')).toBeUndefined();
    expect(readVerifiedSha('stamp', () => '{"sha":"HEAD"}')).toBeUndefined();
    expect(readVerifiedSha('stamp', () => '{"sha":42}')).toBeUndefined();
  });

  it('refuses to stamp anything but a commit SHA', () => {
    expect(() =>
      writeVerifiedStamp({ stampPath: 'stamp', sha: 'HEAD', writeFile: () => {} }),
    ).toThrow(/not a commit SHA/u);
  });
});

describe('checkIsVerifiedPush', () => {
  it('accepts a push whose every ref is the verified SHA', () => {
    expect(
      checkIsVerifiedPush({
        pushedRefList: [{ localSha: VERIFIED_SHA }],
        verifiedSha: VERIFIED_SHA,
      }),
    ).toBe(true);
  });

  it('rejects a push of any other SHA, or of several refs where one differs', () => {
    expect(
      checkIsVerifiedPush({ pushedRefList: [{ localSha: OTHER_SHA }], verifiedSha: VERIFIED_SHA }),
    ).toBe(false);
    expect(
      checkIsVerifiedPush({
        pushedRefList: [{ localSha: VERIFIED_SHA }, { localSha: OTHER_SHA }],
        verifiedSha: VERIFIED_SHA,
      }),
    ).toBe(false);
  });

  it('rejects when there is no stamp or nothing is pushed', () => {
    expect(
      checkIsVerifiedPush({ pushedRefList: [{ localSha: VERIFIED_SHA }], verifiedSha: undefined }),
    ).toBe(false);
    expect(checkIsVerifiedPush({ pushedRefList: [], verifiedSha: VERIFIED_SHA })).toBe(false);
  });
});
