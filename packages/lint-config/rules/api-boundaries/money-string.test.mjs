import { describe, expect, it } from 'vitest';

import { checkIsMoneyName, checkIsNumberType, getNumberEvidenceList } from './money-string.mjs';

const NUMBER = { type: 'TSNumberKeyword' };
const STRING = { type: 'TSStringKeyword' };

const prepareDecorator = (name, argumentList = []) => ({
  expression: {
    type: 'CallExpression',
    callee: { type: 'Identifier', name },
    arguments: argumentList,
  },
});

const prepareTypeOption = (value) => ({
  type: 'ObjectExpression',
  properties: [{ type: 'Property', key: { type: 'Identifier', name: 'type' }, value }],
});

describe('checkIsMoneyName', () => {
  it('recognises money words in camelCase names', () => {
    ['amount', 'total', 'totalExpense', 'income', 'net', 'monthlyBalance'].forEach((name) => {
      expect(checkIsMoneyName(name)).toBe(true);
    });
  });

  it('does not take counts or unrelated names for money', () => {
    ['totalRows', 'transactionCount', 'share', 'network', 'rank', 'deletedCount'].forEach(
      (name) => {
        expect(checkIsMoneyName(name)).toBe(false);
      },
    );
  });
});

describe('checkIsNumberType', () => {
  it('finds a number in unions, arrays and plain keywords', () => {
    expect(checkIsNumberType(NUMBER)).toBe(true);
    expect(
      checkIsNumberType({ type: 'TSUnionType', types: [NUMBER, { type: 'TSNullKeyword' }] }),
    ).toBe(true);
    expect(checkIsNumberType({ type: 'TSArrayType', elementType: NUMBER })).toBe(true);
    expect(checkIsNumberType(STRING)).toBe(false);
    expect(checkIsNumberType(undefined)).toBe(false);
  });
});

describe('getNumberEvidenceList', () => {
  it('reports the TypeScript type, a number validator and an OpenAPI number type', () => {
    const property = {
      typeAnnotation: { typeAnnotation: NUMBER },
      decorators: [
        prepareDecorator('IsNumber'),
        prepareDecorator('ApiProperty', [
          prepareTypeOption({ type: 'Identifier', name: 'Number' }),
        ]),
      ],
    };

    expect(getNumberEvidenceList(property)).toHaveLength(3);
  });

  it('accepts a string property with a string OpenAPI type', () => {
    const property = {
      typeAnnotation: { typeAnnotation: STRING },
      decorators: [
        prepareDecorator('ApiProperty', [prepareTypeOption({ type: 'Literal', value: 'string' })]),
      ],
    };

    expect(getNumberEvidenceList(property)).toEqual([]);
  });
});
