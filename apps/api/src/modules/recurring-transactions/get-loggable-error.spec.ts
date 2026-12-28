import { describe, expect, it } from 'vitest';

import { getLoggableError } from './get-loggable-error';

describe('getLoggableError', () => {
  it('takes the fields of the cause', () => {
    const cause = Object.assign(new Error('lost'), { code: '57P01', detail: 'row' });

    expect(getLoggableError(new Error('query with values', { cause }))).toEqual({
      name: 'Error',
      message: 'lost',
      code: '57P01',
    });
  });

  it('takes the fields of an error without a cause', () => {
    expect(getLoggableError(new TypeError('wrong'))).toEqual({
      name: 'TypeError',
      message: 'wrong',
    });
  });

  it('writes nothing of a thrown value that is not an error', () => {
    expect(getLoggableError('text with an amount')).toEqual({ name: 'UnknownError' });
  });
});
