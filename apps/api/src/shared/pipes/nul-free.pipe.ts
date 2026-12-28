import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';

import { BadRequestException, Injectable } from '@nestjs/common';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

import { checkIsNulFree, formatNulFreeMessage } from '../validators/is-nul-free.decorator';

const FALLBACK_FIELD_NAME = 'value';

@Injectable()
export class NulFreePipe implements PipeTransform<string, string> {
  transform(value: string, { data = FALLBACK_FIELD_NAME }: ArgumentMetadata): string {
    if (!checkIsNulFree(value)) {
      throw new BadRequestException({
        code: ErrorCode.ValidationError,
        message: [formatNulFreeMessage(data)],
      });
    }

    return value;
  }
}
