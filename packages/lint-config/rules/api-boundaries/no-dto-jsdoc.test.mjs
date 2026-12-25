import { describe, expect, it } from 'vitest';

import { checkIsAppliedFile, checkIsJsdoc } from './no-dto-jsdoc.mjs';

describe('checkIsJsdoc', () => {
  it('knows a JSDoc block from the other comments', () => {
    expect(checkIsJsdoc({ type: 'Block', value: '* The email. ' })).toBe(true);
    expect(checkIsJsdoc({ type: 'Block', value: ' plain ' })).toBe(false);
    expect(checkIsJsdoc({ type: 'Line', value: '* not a block' })).toBe(false);
  });
});

describe('checkIsAppliedFile', () => {
  it('applies to the DTO files of the API', () => {
    expect(checkIsAppliedFile('apps/api/src/modules/users/dtos/update-user.dto.ts')).toBe(true);
    expect(checkIsAppliedFile('apps/api/src/modules/users/users.service.ts')).toBe(false);
    expect(checkIsAppliedFile('packages/entities/src/category/model/category.dto.ts')).toBe(false);
  });
});
