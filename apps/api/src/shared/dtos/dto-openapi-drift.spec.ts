import { ApiProperty, ApiPropertyOptional, DECORATORS } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
  ValidationTypes,
  getMetadataStorage,
} from 'class-validator';
import { globSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, it } from 'vitest';

type DtoClass = new () => object;

type SchemaConstraints = Record<string, unknown>;

interface AppliedValidator {
  name: string;
  argumentList: unknown[];
}

type ConstraintMapper = (argumentList: unknown[]) => SchemaConstraints;

const SOURCE_ROOT = join(__dirname, '..', '..');
const DTO_FILE_PATTERN = '**/*.dto.ts';
const OPTIONAL_VALIDATOR = 'isOptional';
const ARRAY_NOT_EMPTY_MIN_ITEMS = 1;

const EXPECTED_CONSTRAINTS_BY_VALIDATOR: Record<string, ConstraintMapper> = {
  min: ([minimum]) => ({ minimum }),
  max: ([maximum]) => ({ maximum }),
  minLength: ([minLength]) => ({ minLength }),
  maxLength: ([maxLength]) => ({ maxLength }),
  isLength: ([minLength, maxLength]) =>
    maxLength === undefined ? { minLength } : { minLength, maxLength },
  arrayMinSize: ([minItems]) => ({ minItems }),
  arrayMaxSize: ([maxItems]) => ({ maxItems }),
  arrayNotEmpty: () => ({ minItems: ARRAY_NOT_EMPTY_MIN_ITEMS }),
  arrayUnique: () => ({ uniqueItems: true }),
  isDivisibleBy: ([multipleOf]) => ({ multipleOf }),
  isIn: ([valueList]) => ({ enum: valueList }),
  isEmail: () => ({ format: 'email' }),
  isUuid: () => ({ format: 'uuid' }),
  isUrl: () => ({ format: 'uri' }),
};

const checkIsRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const checkIsDtoClass = (value: unknown): value is DtoClass => typeof value === 'function';

const getSchemaOptions = (dtoClass: DtoClass, propertyName: string): unknown =>
  Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, dtoClass.prototype, propertyName);

const getDocumentedValue = (schemaOptions: Record<string, unknown>, keyword: string): unknown => {
  if (keyword === 'enum' && checkIsRecord(schemaOptions.items)) {
    return schemaOptions.items.enum;
  }

  return schemaOptions[keyword];
};

const checkSkipsUndefined = (condition: unknown): boolean =>
  typeof condition === 'function' && condition({}, undefined) === false;

const checkIsOptionalValidator = ({ name, argumentList }: AppliedValidator): boolean =>
  name === OPTIONAL_VALIDATOR ||
  (name === ValidationTypes.CONDITIONAL_VALIDATION && argumentList.some(checkSkipsUndefined));

const getPropertyDriftList = (
  dtoClass: DtoClass,
  propertyName: string,
  validatorList: AppliedValidator[],
): string[] => {
  const propertyPath = `${dtoClass.name}.${propertyName}`;
  const schemaOptions = getSchemaOptions(dtoClass, propertyName);

  if (!checkIsRecord(schemaOptions)) {
    return [`${propertyPath}: validated by class-validator but has no @ApiProperty`];
  }

  const isOptional = validatorList.some(checkIsOptionalValidator);
  const isDocumentedOptional = schemaOptions.required === false;
  const requiredDriftList =
    isOptional === isDocumentedOptional
      ? []
      : [
          `${propertyPath}: the validators treat it as ${isOptional ? 'optional' : 'required'} but @ApiProperty documents it as ${isDocumentedOptional ? 'optional' : 'required'}`,
        ];

  const constraintDriftList = validatorList.flatMap((validator) => {
    const expectedConstraints =
      EXPECTED_CONSTRAINTS_BY_VALIDATOR[validator.name]?.(validator.argumentList) ?? {};

    return Object.entries(expectedConstraints)
      .filter(
        ([keyword, expectedValue]) =>
          !isDeepStrictEqual(getDocumentedValue(schemaOptions, keyword), expectedValue),
      )
      .map(
        ([keyword, expectedValue]) =>
          `${propertyPath}: ${validator.name} expects ${keyword}=${JSON.stringify(expectedValue)} but @ApiProperty has ${keyword}=${JSON.stringify(getDocumentedValue(schemaOptions, keyword))}`,
      );
  });

  return [...requiredDriftList, ...constraintDriftList];
};

const getDriftList = (dtoClass: DtoClass): string[] => {
  const validatorListByProperty = new Map<string, AppliedValidator[]>();

  for (const metadata of getMetadataStorage().getTargetValidationMetadatas(
    dtoClass,
    '',
    false,
    false,
  )) {
    const validatorList = validatorListByProperty.get(metadata.propertyName) ?? [];
    const argumentList: unknown[] = Array.isArray(metadata.constraints) ? metadata.constraints : [];
    validatorList.push({ name: metadata.name ?? metadata.type, argumentList });
    validatorListByProperty.set(metadata.propertyName, validatorList);
  }

  return [...validatorListByProperty].flatMap(([propertyName, validatorList]) =>
    getPropertyDriftList(dtoClass, propertyName, validatorList),
  );
};

const loadDtoClassList = async (): Promise<DtoClass[]> => {
  const filePathList = globSync(DTO_FILE_PATTERN, { cwd: SOURCE_ROOT });
  const moduleList: unknown[] = await Promise.all(
    filePathList.map((filePath) => import(join(SOURCE_ROOT, filePath))),
  );

  return moduleList.flatMap((moduleExports) =>
    checkIsRecord(moduleExports) ? Object.values(moduleExports).filter(checkIsDtoClass) : [],
  );
};

const FIXTURE_MAX_LENGTH = 5;
const FIXTURE_MINIMUM = 1;
const FIXTURE_DOCUMENTED_MINIMUM = 2;
const FIXTURE_VALUE_LIST = ['a', 'b'];

class AlignedFixtureDto {
  @ApiPropertyOptional({ maxLength: FIXTURE_MAX_LENGTH })
  @IsOptional()
  @IsString()
  @MaxLength(FIXTURE_MAX_LENGTH)
  name?: string;

  @ApiProperty({ type: [String], uniqueItems: true })
  @ArrayUnique()
  tagList!: string[];

  @ApiProperty({ enum: FIXTURE_VALUE_LIST })
  @IsIn(FIXTURE_VALUE_LIST)
  kind!: string;
}

class DriftedFixtureDto {
  @ApiProperty()
  @IsString()
  @MaxLength(FIXTURE_MAX_LENGTH)
  name!: string;

  @ApiProperty({ minimum: FIXTURE_DOCUMENTED_MINIMUM })
  @IsOptional()
  @Min(FIXTURE_MINIMUM)
  amount?: number;

  @IsString()
  undocumented!: string;
}

class OptionalValidateIfFixtureDto {
  @ApiPropertyOptional()
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  name?: string;
}

class RequiredValidateIfFixtureDto {
  @ApiPropertyOptional()
  @ValidateIf((_dto, value) => value !== null)
  @IsString()
  name?: string;
}

describe('DTO validation and OpenAPI constraints', () => {
  it('reports nothing for a DTO whose decorators agree', () => {
    expect(getDriftList(AlignedFixtureDto)).toEqual([]);
  });

  it('reports a missing constraint, a different value, a required mismatch and a missing @ApiProperty', () => {
    expect(getDriftList(DriftedFixtureDto)).toEqual([
      'DriftedFixtureDto.name: maxLength expects maxLength=5 but @ApiProperty has maxLength=undefined',
      'DriftedFixtureDto.amount: the validators treat it as optional but @ApiProperty documents it as required',
      'DriftedFixtureDto.amount: min expects minimum=1 but @ApiProperty has minimum=2',
      'DriftedFixtureDto.undocumented: validated by class-validator but has no @ApiProperty',
    ]);
  });

  it('treats a @ValidateIf that skips undefined as optional', () => {
    expect(getDriftList(OptionalValidateIfFixtureDto)).toEqual([]);
  });

  it('reports a required mismatch for a @ValidateIf that still validates undefined', () => {
    expect(getDriftList(RequiredValidateIfFixtureDto)).toEqual([
      'RequiredValidateIfFixtureDto.name: the validators treat it as required but @ApiProperty documents it as optional',
    ]);
  });

  it('finds every DTO class under src', async () => {
    const dtoClassList = await loadDtoClassList();

    expect(dtoClassList.map((dtoClass) => dtoClass.name)).toEqual(
      expect.arrayContaining(['PaginationQueryDto', 'FindTransactionsQueryDto', 'UpdateUserDto']),
    );
  });

  it('documents every class-validator constraint of every DTO in its @ApiProperty', async () => {
    const dtoClassList = await loadDtoClassList();

    expect(dtoClassList.flatMap(getDriftList)).toEqual([]);
  });
});
