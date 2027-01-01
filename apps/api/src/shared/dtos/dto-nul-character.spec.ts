import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
  getMetadataStorage,
} from 'class-validator';
import { describe, expect, it } from 'vitest';

import type { DtoClass } from '../../../test/helpers/load-dto-classes';

import { loadDtoClassList } from '../../../test/helpers/load-dto-classes';
import { IsCalendarDate } from '../validators/is-calendar-date.decorator';
import { IsNulFree } from '../validators/is-nul-free.decorator';

interface AppliedValidator {
  name: string;
  isEach: boolean;
}

const LIST_VALIDATOR = 'isArray';
const NUL_REJECTING_VALIDATOR_SET: ReadonlySet<string> = new Set([
  'isNulFree',
  'isIn',
  'isCalendarDate',
  'isInt',
  'isNumber',
  'isBoolean',
  'nestedValidation',
]);

const checkRejectsNul = (validatorList: AppliedValidator[]): boolean => {
  const isList = validatorList.some(({ name, isEach }) => name === LIST_VALIDATOR || isEach);

  return validatorList.some(
    ({ name, isEach }) => NUL_REJECTING_VALIDATOR_SET.has(name) && (isEach || !isList),
  );
};

const getUnprotectedFieldList = (dtoClass: DtoClass): string[] => {
  const validatorListByProperty = new Map<string, AppliedValidator[]>();

  for (const metadata of getMetadataStorage().getTargetValidationMetadatas(
    dtoClass,
    '',
    false,
    false,
  )) {
    const validatorList = validatorListByProperty.get(metadata.propertyName) ?? [];
    validatorList.push({ name: metadata.name ?? metadata.type, isEach: metadata.each });
    validatorListByProperty.set(metadata.propertyName, validatorList);
  }

  return [...validatorListByProperty]
    .filter(([, validatorList]) => !checkRejectsNul(validatorList))
    .map(([propertyName]) => `${dtoClass.name}.${propertyName}`);
};

const FIXTURE_MAX_LENGTH = 5;
const FIXTURE_PATTERN = /^a/;
const FIXTURE_VALUE_LIST = ['a', 'b'];

class UnprotectedFixtureDto {
  @IsOptional()
  @IsString()
  text?: string;

  @MaxLength(FIXTURE_MAX_LENGTH)
  shortText!: string;

  @Matches(FIXTURE_PATTERN)
  patternText!: string;

  @IsArray()
  @IsString({ each: true })
  @IsNulFree()
  textList!: string[];

  @IsString({ each: true })
  @IsNulFree()
  tagList!: string[];
}

class ProtectedFixtureDto {
  @IsString()
  @IsNulFree()
  text!: string;

  @IsArray()
  @IsString({ each: true })
  @IsNulFree({ each: true })
  textList!: string[];

  @IsIn(FIXTURE_VALUE_LIST)
  kind!: string;

  @IsCalendarDate()
  date!: string;

  @IsInt()
  count!: number;

  @IsNumber()
  fraction!: number;

  @IsBoolean()
  isActive!: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  partList!: object[];
}

describe('DTO fields and the character U+0000', () => {
  it('names a text field without the rule and a list whose rule does not check each element', () => {
    expect(getUnprotectedFieldList(UnprotectedFixtureDto)).toEqual([
      'UnprotectedFixtureDto.text',
      'UnprotectedFixtureDto.shortText',
      'UnprotectedFixtureDto.patternText',
      'UnprotectedFixtureDto.textList',
      'UnprotectedFixtureDto.tagList',
    ]);
  });

  it('names no field that has the rule or accepts a closed set of values', () => {
    expect(getUnprotectedFieldList(ProtectedFixtureDto)).toEqual([]);
  });

  it('finds the rule or a closed set of values on every validated field of every DTO', async () => {
    const dtoClassList = await loadDtoClassList();

    expect(dtoClassList.flatMap(getUnprotectedFieldList)).toEqual([]);
  });
});
