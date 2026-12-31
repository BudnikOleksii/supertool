import { describe, expect, it } from 'vitest';

import { getRecordErrorKey } from './get-record-error-key';

describe('getRecordErrorKey', () => {
  it.each([
    { errorCode: null, isDishStored: true, key: null },
    { errorCode: 'UNKNOWN', isDishStored: false, key: 'UNKNOWN' },
    { errorCode: 'UNKNOWN', isDishStored: true, key: 'dishStored' },
    { errorCode: 'UNAUTHORIZED', isDishStored: true, key: 'UNAUTHORIZED' },
    { errorCode: 'NOT_FOUND', isDishStored: false, key: 'dishNotFound' },
    { errorCode: 'NOT_FOUND', isDishStored: true, key: 'dishNotFound' },
  ])('$errorCode, dish stored: $isDishStored → $key', ({ key, ...input }) => {
    expect(getRecordErrorKey(input)).toBe(key);
  });
});
