import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';

import { checkIsDishLinkRefused } from './check-is-dish-link-refused';

const MESSAGE_LENGTH = 100;
const DISH_CONSTRAINT = 'diary_entries_dish_id_dishes_id_fk';

const buildDatabaseError = (code: string, constraint: string): DatabaseError =>
  Object.assign(new DatabaseError('refused', MESSAGE_LENGTH, 'error'), { code, constraint });

const buildRefusal = (code: string, constraint: string): DrizzleQueryError =>
  new DrizzleQueryError('insert', [], buildDatabaseError(code, constraint));

describe('checkIsDishLinkRefused', () => {
  it('accepts a refusal of a dish that no longer exists', () => {
    expect(checkIsDishLinkRefused(buildRefusal('23503', DISH_CONSTRAINT))).toBe(true);
  });

  it.each([
    ['of a deleted user', buildRefusal('23503', 'diary_entries_user_id_users_id_fk')],
    ['with another code', buildRefusal('23514', DISH_CONSTRAINT)],
    ['without a database error', new DrizzleQueryError('insert', [], new Error('lost'))],
    ['that is no failed query', buildDatabaseError('23503', DISH_CONSTRAINT)],
  ])('refuses an error %s', (_name, error) => {
    expect(checkIsDishLinkRefused(error)).toBe(false);
  });
});
