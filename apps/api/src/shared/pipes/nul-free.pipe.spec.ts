import type { ArgumentMetadata } from '@nestjs/common';

import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { NulFreePipe } from './nul-free.pipe';

const ID_METADATA: ArgumentMetadata = { type: 'param', metatype: String, data: 'id' };

const catchError = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }

  return undefined;
};

describe('NulFreePipe', () => {
  it('rejects a value with U+0000 and names the parameter', () => {
    const error = catchError(() => new NulFreePipe().transform('a\u0000b', ID_METADATA));

    expect(error).toBeInstanceOf(BadRequestException);
    expect(error instanceof BadRequestException && error.getResponse()).toEqual({
      code: ErrorCode.ValidationError,
      message: ['id must not contain the character U+0000'],
    });
  });

  it.each(['0192f1a0-1c2d-7e3f-8a9b-0c1d2e3f4a5b', 'a\u0001b', ''])(
    'returns %j unchanged',
    (value) => {
      expect(new NulFreePipe().transform(value, ID_METADATA)).toBe(value);
    },
  );
});
