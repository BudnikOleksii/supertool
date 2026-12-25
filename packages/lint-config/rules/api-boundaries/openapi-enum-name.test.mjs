import { describe, expect, it } from 'vitest';

import { checkIsAppliedFile, getForeignEnumNameList } from './openapi-enum-name.mjs';

const prepareProperty = ({ key = { type: 'Identifier', name: 'enumName' }, value, computed }) => ({
  type: 'Property',
  computed: computed ?? false,
  key,
  value,
});
const prepareObject = (...propertyList) => ({
  type: 'ObjectExpression',
  properties: propertyList,
});
const prepareMember = (objectName) => ({
  type: 'MemberExpression',
  object: { type: 'Identifier', name: objectName },
  property: { type: 'Identifier', name: 'role' },
});
const STRING_LITERAL = { type: 'Literal', value: 'Role' };

describe('getForeignEnumNameList', () => {
  it('accepts a member of OPENAPI_ENUM_NAME', () => {
    expect(
      getForeignEnumNameList(
        prepareObject(prepareProperty({ value: prepareMember('OPENAPI_ENUM_NAME') })),
      ),
    ).toEqual([]);
  });

  it.each([
    ['a string literal', STRING_LITERAL],
    ['another constant', { type: 'Identifier', name: 'ROLE_ENUM_NAME' }],
    ['the map itself', { type: 'Identifier', name: 'OPENAPI_ENUM_NAME' }],
    ['a member of another map', prepareMember('ENUM_NAME')],
  ])('returns the property whose value is %s', (_name, value) => {
    const property = prepareProperty({ value });

    expect(getForeignEnumNameList(prepareObject(property))).toEqual([property]);
  });

  it('reads a quoted key and ignores other keys, computed keys and spreads', () => {
    const quoted = prepareProperty({
      key: { type: 'Literal', value: 'enumName' },
      value: STRING_LITERAL,
    });

    expect(
      getForeignEnumNameList(
        prepareObject(
          quoted,
          prepareProperty({ key: { type: 'Identifier', name: 'name' }, value: STRING_LITERAL }),
          prepareProperty({ computed: true, value: STRING_LITERAL }),
          { type: 'SpreadElement', argument: { type: 'Identifier', name: 'options' } },
        ),
      ),
    ).toEqual([quoted]);
  });
});

describe('checkIsAppliedFile', () => {
  it('applies to the sources of the API without its tests', () => {
    expect(checkIsAppliedFile('apps/api/src/shared/dtos/error-response.dto.ts')).toBe(true);
    expect(checkIsAppliedFile('apps/api/src/shared/dtos/drift.spec.ts')).toBe(false);
    expect(checkIsAppliedFile('apps/api/test/integration/users.integration.spec.ts')).toBe(false);
    expect(checkIsAppliedFile('packages/entities/src/category/lib/enum-name.ts')).toBe(false);
  });
});
