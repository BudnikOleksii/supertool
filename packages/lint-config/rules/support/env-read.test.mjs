import { describe, expect, it } from 'vitest';

import { listProcessNames, prepareEnvReadVisitor } from './env-read.mjs';

const LOCAL = { type: 'Identifier', name: 'nodeProcess' };
const DEFAULT_IMPORT = { type: 'ImportDefaultSpecifier', local: LOCAL };
const NAMESPACE_IMPORT = { type: 'ImportNamespaceSpecifier', local: LOCAL };

const prepareNamedImport = (name, local = LOCAL) => ({
  type: 'ImportSpecifier',
  imported: { type: 'Identifier', name },
  local,
});

const prepareImport = (specifier, source = 'node:process') => ({
  type: 'ImportDeclaration',
  source: { type: 'Literal', value: source },
  specifiers: [specifier],
});

const prepareProgram = (...body) => ({ type: 'Program', body });

const prepareEnvRead = (name) => ({
  type: 'MemberExpression',
  object: { type: 'Identifier', name },
  property: { type: 'Identifier', name: 'env' },
  computed: false,
});

const countReads = (program, name) => {
  const readList = [];
  const visitor = prepareEnvReadVisitor((node) => readList.push(node));

  visitor.Program(program);
  visitor.MemberExpression(prepareEnvRead(name));

  return readList.length;
};

describe('listProcessNames', () => {
  it.each([
    ['a default import', DEFAULT_IMPORT],
    ['a namespace import', NAMESPACE_IMPORT],
    ['{ default as … }', prepareNamedImport('default')],
  ])('finds the local name of %s, with and without "node:"', (_name, specifier) => {
    ['process', 'node:process'].forEach((source) => {
      expect(listProcessNames(prepareProgram(prepareImport(specifier, source)))).toEqual([
        'nodeProcess',
      ]);
    });
  });

  it('skips a named import of the module and every other module', () => {
    expect(
      listProcessNames(
        prepareProgram(
          prepareImport(prepareNamedImport('env')),
          prepareImport(DEFAULT_IMPORT, 'node:path'),
          { type: 'ExpressionStatement' },
        ),
      ),
    ).toEqual([]);
  });
});

describe('prepareEnvReadVisitor', () => {
  it('reports env of an imported process, and of no other name', () => {
    const program = prepareProgram(prepareImport(DEFAULT_IMPORT));

    expect(countReads(program, 'nodeProcess')).toBe(1);
    expect(countReads(program, 'settings')).toBe(0);
    expect(countReads(prepareProgram(), 'nodeProcess')).toBe(0);
  });
});
