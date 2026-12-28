import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { globSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { IsBoundedDateRange } from './is-bounded-date-range.decorator';
import { IsCalendarDate } from './is-calendar-date.decorator';
import { IsFirstDayOfMonth } from './is-first-day-of-month.decorator';
import { IsNulFree } from './is-nul-free.decorator';
import { IsOrderedDateRange } from './is-ordered-date-range.decorator';

const SOURCE_FILE_PATTERN = '**/*.ts';
const SPEC_FILE_SUFFIX = '.spec.ts';
const DECORATOR_NAME_PATTERN = /^Is[A-Z]/;
const FIXTURE_MAX_DAYS = 1;

interface ValidatorFixture {
  dtoClass: new () => object;
  invalidInput: Record<string, unknown>;
}

@IsBoundedDateRange('dateFrom', 'dateTo', FIXTURE_MAX_DAYS)
class BoundedDateRangeFixtureDto {
  dateFrom!: string;

  dateTo!: string;
}

class CalendarDateFixtureDto {
  @IsCalendarDate()
  date!: string;
}

class FirstDayOfMonthFixtureDto {
  @IsFirstDayOfMonth()
  date!: string;
}

class NulFreeFixtureDto {
  @IsNulFree()
  note!: string;
}

@IsOrderedDateRange('dateFrom', 'dateTo')
class OrderedDateRangeFixtureDto {
  dateFrom!: string;

  dateTo!: string;
}

const FIXTURE_BY_DECORATOR_NAME: Record<string, ValidatorFixture> = {
  IsBoundedDateRange: {
    dtoClass: BoundedDateRangeFixtureDto,
    invalidInput: { dateFrom: '2025-02-01', dateTo: '2025-02-10' },
  },
  IsCalendarDate: {
    dtoClass: CalendarDateFixtureDto,
    invalidInput: { date: '2025-02-30' },
  },
  IsFirstDayOfMonth: {
    dtoClass: FirstDayOfMonthFixtureDto,
    invalidInput: { date: '2025-02-02' },
  },
  IsNulFree: {
    dtoClass: NulFreeFixtureDto,
    invalidInput: { note: 'a\u0000b' },
  },
  IsOrderedDateRange: {
    dtoClass: OrderedDateRangeFixtureDto,
    invalidInput: { dateFrom: '2025-02-10', dateTo: '2025-02-01' },
  },
};

const sourceFileList = globSync(SOURCE_FILE_PATTERN, { cwd: __dirname }).filter(
  (filePath) => !filePath.endsWith(SPEC_FILE_SUFFIX),
);

const loadDecoratorNameList = async (filePath: string): Promise<string[]> => {
  const moduleExports: object = await import(join(__dirname, filePath));

  return Object.keys(moduleExports).filter((name) => DECORATOR_NAME_PATTERN.test(name));
};

describe('custom validators', () => {
  it.each(sourceFileList)('finds a decorator in %s', async (filePath) => {
    expect(await loadDecoratorNameList(filePath)).not.toEqual([]);
  });

  it('has a fixture for every decorator', async () => {
    const decoratorNameList = await Promise.all(sourceFileList.map(loadDecoratorNameList));

    expect(new Set(decoratorNameList.flat())).toEqual(
      new Set(Object.keys(FIXTURE_BY_DECORATOR_NAME)),
    );
  });

  it.each(Object.entries(FIXTURE_BY_DECORATOR_NAME))(
    '%s answers with a message',
    async (_decoratorName, { dtoClass, invalidInput }) => {
      const errorList = await validate(plainToInstance(dtoClass, invalidInput));
      const messageList = errorList.flatMap((error) => Object.values(error.constraints ?? {}));

      expect(messageList).not.toEqual([]);
      expect(messageList.filter((message) => message.trim() === '')).toEqual([]);
    },
  );
});
