import type { Type } from '@nestjs/common';

import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { CreateCategoryDto } from './create-category.dto';
import { UpdateCategoryDto } from './update-category.dto';

const LIMIT = { amount: '5000.00', currency: 'UAH' };
const LARGEST_LIMIT = { amount: '999999999999.99', currency: 'UAH' };
const CREATE_BODY = { name: 'Food', type: 'expense' };

const WRONG_LIMIT_LIST: [string, unknown][] = [
  ['a number as the amount', { ...LIMIT, amount: Number(LIMIT.amount) }],
  ['the amount 0', { ...LIMIT, amount: '0' }],
  ['the amount 0.00', { ...LIMIT, amount: '0.00' }],
  ['a negative amount', { ...LIMIT, amount: '-1' }],
  ['three decimals', { ...LIMIT, amount: '1.234' }],
  ['an amount above the largest one', { ...LIMIT, amount: '1000000000000' }],
  ['an empty amount', { ...LIMIT, amount: '' }],
  ['a comma in the amount', { ...LIMIT, amount: '1,5' }],
  ['no amount', { currency: LIMIT.currency }],
  ['null as the amount', { ...LIMIT, amount: null }],
  ['no currency', { amount: LIMIT.amount }],
  ['null as the currency', { ...LIMIT, currency: null }],
  ['an unknown currency', { ...LIMIT, currency: 'XXX' }],
  ['a lower-case currency', { ...LIMIT, currency: 'uah' }],
  ['a text', '5000.00'],
  ['an empty list', []],
  ['a list with a valid limit', [LIMIT]],
];

const pipe = new ValidationPipe({ whitelist: true, transform: true });

const validateBody = async <Dto>(metatype: Type<Dto>, body: unknown): Promise<Dto> =>
  (await pipe.transform(body, { type: 'body', metatype })) as Dto;

const createWith = async (monthlyLimit: unknown): Promise<CreateCategoryDto> =>
  validateBody(CreateCategoryDto, { ...CREATE_BODY, monthlyLimit });

const updateWith = async (monthlyLimit: unknown): Promise<UpdateCategoryDto> =>
  validateBody(UpdateCategoryDto, { monthlyLimit });

describe('MonthlyLimitDto in the category requests', () => {
  it.each(WRONG_LIMIT_LIST)('rejects %s', async (_title, monthlyLimit) => {
    await expect(createWith(monthlyLimit)).rejects.toBeInstanceOf(BadRequestException);
    await expect(updateWith(monthlyLimit)).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([LIMIT, LARGEST_LIMIT])('accepts $amount', async (monthlyLimit) => {
    await expect(createWith(monthlyLimit)).resolves.toMatchObject({ monthlyLimit });
    await expect(updateWith(monthlyLimit)).resolves.toMatchObject({ monthlyLimit });
  });

  it('accepts a request without a limit and leaves it undefined', async () => {
    const created = await validateBody(CreateCategoryDto, CREATE_BODY);
    const updated = await validateBody(UpdateCategoryDto, { name: 'Food' });

    expect(created.monthlyLimit).toBeUndefined();
    expect(updated.monthlyLimit).toBeUndefined();
  });

  it('accepts null only in an update', async () => {
    await expect(createWith(null)).rejects.toBeInstanceOf(BadRequestException);
    await expect(updateWith(null)).resolves.toMatchObject({ monthlyLimit: null });
  });
});
