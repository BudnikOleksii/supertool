import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { FindTrendQueryDto } from './find-trend-query.dto';

const validateQuery = async (input: Record<string, unknown>): Promise<string[]> => {
  const dto = plainToInstance(FindTrendQueryDto, input);
  const errorList = await validate(dto);

  return errorList.map((error) => error.property);
};

interface PropertyConstraints {
  property: string;
  constraintNameList: string[];
}

const validateQueryConstraints = async (
  input: Record<string, unknown>,
): Promise<PropertyConstraints[]> => {
  const dto = plainToInstance(FindTrendQueryDto, input);
  const errorList = await validate(dto);

  return errorList.map((error) => ({
    property: error.property,
    constraintNameList: Object.keys(error.constraints ?? {}),
  }));
};

describe('FindTrendQueryDto', () => {
  it('accepts a window where dateTo is after dateFrom', async () => {
    const actualErrorList = await validateQuery({ dateFrom: '2024-03-01', dateTo: '2025-02-28' });

    expect(actualErrorList).toEqual([]);
  });

  it('accepts a window where dateTo equals dateFrom', async () => {
    const actualErrorList = await validateQuery({ dateFrom: '2025-02-01', dateTo: '2025-02-01' });

    expect(actualErrorList).toEqual([]);
  });

  it('rejects a reversed window where dateTo precedes dateFrom', async () => {
    const actualErrorList = await validateQuery({ dateFrom: '2025-03-01', dateTo: '2025-02-28' });

    expect(actualErrorList).toEqual(['dateTo']);
  });

  it('rejects a malformed date', async () => {
    const actualErrorList = await validateQuery({ dateFrom: '2024-3-1', dateTo: '2025-02-28' });

    expect(actualErrorList).toContain('dateFrom');
  });

  it('rejects a shaped-but-invalid calendar date', async () => {
    const actualErrorList = await validateQuery({ dateFrom: '2024-02-30', dateTo: '2025-02-28' });

    expect(actualErrorList).toContain('dateFrom');
  });

  it('rejects a window whose span exceeds the analytics maximum range', async () => {
    const actualErrorList = await validateQuery({ dateFrom: '2020-01-01', dateTo: '2025-01-01' });

    expect(actualErrorList).toEqual(['dateTo']);
  });

  it('rejects a dateFrom inside a month with the first-day-of-month constraint only', async () => {
    const actualErrorList = await validateQueryConstraints({
      dateFrom: '2024-03-15',
      dateTo: '2025-02-28',
    });

    expect(actualErrorList).toEqual([
      { property: 'dateFrom', constraintNameList: ['isFirstDayOfMonth'] },
    ]);
  });

  it.each(['2024-3-1', '2024-02-30'])(
    'rejects %s, which is not a calendar date, without the first-day-of-month constraint',
    async (dateFrom) => {
      const actualErrorList = await validateQueryConstraints({ dateFrom, dateTo: '2025-02-28' });
      const dateFromError = actualErrorList.find((error) => error.property === 'dateFrom');

      expect(dateFromError?.constraintNameList).toContain('isCalendarDate');
      expect(dateFromError?.constraintNameList).not.toContain('isFirstDayOfMonth');
    },
  );
});
