import { describe, expect, it } from 'vitest';

import { checkIsProviderClass, getParameterProblemList } from './explicit-inject.mjs';

const prepareIdentifier = (name) => ({ type: 'Identifier', name });

const prepareDecorator = (name, argumentList = []) => ({
  expression: { type: 'CallExpression', callee: prepareIdentifier(name), arguments: argumentList },
});

const prepareParameter = ({ typeName, decoratorList = [] }) => ({
  type: 'TSParameterProperty',
  decorators: decoratorList,
  parameter: {
    ...prepareIdentifier('dependency'),
    typeAnnotation: {
      typeAnnotation: { type: 'TSTypeReference', typeName: prepareIdentifier(typeName) },
    },
  },
});

const check = ({ parameter, typeOnlyNameList = [] }) =>
  getParameterProblemList({ parameter, className: 'UsersService', typeOnlyNameList });

describe('checkIsProviderClass', () => {
  it('recognises @Injectable and @Controller', () => {
    expect(checkIsProviderClass({ decorators: [prepareDecorator('Injectable')] })).toBe(true);
    expect(checkIsProviderClass({ decorators: [prepareDecorator('Controller', [])] })).toBe(true);
    expect(checkIsProviderClass({ decorators: [prepareDecorator('Module')] })).toBe(false);
    expect(checkIsProviderClass({ decorators: [] })).toBe(false);
  });
});

describe('getParameterProblemList', () => {
  it('reports a parameter without @Inject', () => {
    expect(check({ parameter: prepareParameter({ typeName: 'UsersRepository' }) })).toHaveLength(1);
  });

  it('accepts a parameter with @Inject of its class', () => {
    const parameter = prepareParameter({
      typeName: 'UsersRepository',
      decoratorList: [prepareDecorator('Inject', [prepareIdentifier('UsersRepository')])],
    });

    expect(check({ parameter })).toEqual([]);
  });

  it('reports an injected class that is imported with import type', () => {
    const parameter = prepareParameter({
      typeName: 'UsersRepository',
      decoratorList: [prepareDecorator('Inject', [prepareIdentifier('UsersRepository')])],
    });
    const actual = check({ parameter, typeOnlyNameList: ['UsersRepository'] });

    expect(actual).toHaveLength(1);
    expect(actual.at(0)).toContain('import type');
  });

  it('accepts a type-only import when a token drives the injection', () => {
    const parameter = prepareParameter({
      typeName: 'Database',
      decoratorList: [prepareDecorator('Inject', [prepareIdentifier('DRIZZLE')])],
    });

    expect(check({ parameter, typeOnlyNameList: ['Database'] })).toEqual([]);
  });
});
