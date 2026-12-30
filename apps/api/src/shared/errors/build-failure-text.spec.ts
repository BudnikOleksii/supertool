import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';

import { buildFailureText } from './build-failure-text';

const MESSAGE_LENGTH = 100;

describe('buildFailureText', () => {
  it('names the query, the message and the code of the database, and no value', () => {
    const cause = Object.assign(
      new DatabaseError('invalid input syntax for type date: "secret"', MESSAGE_LENGTH, 'error'),
      { code: '22007', detail: 'secret' },
    );
    const error = new Error('seed', {
      cause: new DrizzleQueryError('select $1', ['secret'], cause),
    });

    expect(buildFailureText(error)).toBe(
      [
        'seed',
        'caused by: Failed query: select $1',
        'params: [Redacted]',
        'caused by: invalid input syntax for type date: [Redacted] (code 22007)',
      ].join('\n'),
    );
  });

  it('names no code when the database error has none', () => {
    expect(buildFailureText(new DatabaseError('refused', MESSAGE_LENGTH, 'error'))).toBe('refused');
  });

  it('names no code of an error that is no database error', () => {
    const error = Object.assign(new Error('connect refused'), { code: 'ECONNREFUSED' });

    expect(buildFailureText(error)).toBe('connect refused');
  });

  it('gives the message of an error without a cause as it is', () => {
    expect(buildFailureText(new Error('DATABASE_URL is missing'))).toBe('DATABASE_URL is missing');
  });

  it('gives a thrown text without the values of a failed query', () => {
    expect(buildFailureText('stopped')).toBe('stopped');
    expect(buildFailureText('Failed query: select $1\nparams: secret')).toBe(
      'Failed query: select $1\nparams: [Redacted]',
    );
  });
});
