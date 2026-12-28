import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';
import { trimValue } from '../../../shared/transforms/trim-value';
import { IsNulFree } from '../../../shared/validators/is-nul-free.decorator';

export class UpdateUserDto {
  @ApiPropertyOptional({ type: String, minLength: NAME_MIN_LENGTH, maxLength: NAME_MAX_LENGTH })
  @Transform(trimValue)
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @MinLength(NAME_MIN_LENGTH)
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  firstName?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: NAME_MAX_LENGTH })
  @Transform(trimValue)
  @IsOptional()
  @IsString()
  @MaxLength(NAME_MAX_LENGTH)
  @IsNulFree()
  lastName?: string | null;

  @ApiPropertyOptional({ enum: LOCALE_CODE_LIST, enumName: OPENAPI_ENUM_NAME.localeCode })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(LOCALE_CODE_LIST)
  locale?: string;

  @ApiPropertyOptional({ enum: CURRENCY_CODE_LIST, enumName: OPENAPI_ENUM_NAME.currencyCode })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsIn(CURRENCY_CODE_LIST)
  defaultCurrency?: string;

  @ApiPropertyOptional()
  @ValidateIf((_dto, value) => value !== undefined)
  @IsBoolean()
  onboardingCompleted?: boolean;
}
