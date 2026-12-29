import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { getFrontendLocation } from '../support/frontend-location.mjs';
import { checkIsStorageReference, checkMayUseStorage, webStorage } from './web-storage.mjs';

const prepareIdentifier = (prepareParent) => {
  const node = { type: 'Identifier', name: 'localStorage' };

  node.parent = prepareParent(node);

  return node;
};

const prepareProperty = ({ node, shorthand, containerType }) => ({
  type: 'Property',
  key: node,
  value: shorthand ? node : { type: 'Literal', value: true },
  shorthand,
  parent: { type: containerType },
});

describe('checkIsStorageReference', () => {
  it('reports a bare reference, such as the object of a member call', () => {
    const node = prepareIdentifier((self) => ({
      type: 'MemberExpression',
      object: self,
      property: { type: 'Identifier', name: 'getItem' },
      computed: false,
    }));

    expect(checkIsStorageReference(node)).toBe(true);
  });

  it('skips a member property, which the MemberExpression check handles', () => {
    const node = prepareIdentifier((self) => ({
      type: 'MemberExpression',
      object: { type: 'Identifier', name: 'window' },
      property: self,
      computed: false,
    }));

    expect(checkIsStorageReference(node)).toBe(false);
  });

  it('skips the key of a non-shorthand object-literal property', () => {
    const node = prepareIdentifier((self) =>
      prepareProperty({ node: self, shorthand: false, containerType: 'ObjectExpression' }),
    );

    expect(checkIsStorageReference(node)).toBe(false);
  });

  it('reports a shorthand { localStorage } in an object literal, which reads the global', () => {
    const node = prepareIdentifier((self) =>
      prepareProperty({ node: self, shorthand: true, containerType: 'ObjectExpression' }),
    );

    expect(checkIsStorageReference(node)).toBe(true);
  });

  it('skips a key of an object pattern, which the VariableDeclarator check handles', () => {
    const node = prepareIdentifier((self) =>
      prepareProperty({ node: self, shorthand: true, containerType: 'ObjectPattern' }),
    );

    expect(checkIsStorageReference(node)).toBe(false);
  });

  it('skips class members and type members named like a storage', () => {
    ['PropertyDefinition', 'MethodDefinition', 'TSPropertySignature'].forEach((type) => {
      const node = prepareIdentifier((self) => ({ type, key: self }));

      expect(checkIsStorageReference(node)).toBe(false);
    });
  });
});

describe('checkMayUseStorage', () => {
  it('allows the adapter key-value-store only', () => {
    expect(
      checkMayUseStorage(getFrontendLocation('packages/adapters/key-value-store/src/x.ts')),
    ).toBe(true);
    [
      'packages/adapters/env/src/x.ts',
      'packages/key-value-store/src/x.ts',
      'packages/features/src/key-value-store/ui/x.ts',
      'packages/app-shell/src/providers/x.ts',
      'apps/money-tracker/src/app/error.tsx',
    ].forEach((file) => {
      expect(checkMayUseStorage(getFrontendLocation(file))).toBe(false);
    });
  });
});

describe('webStorage', () => {
  const listMessages = (filename) => {
    const messageList = [];
    const visitor = webStorage.create({
      cwd: '/repo',
      filename: `/repo/${filename}`,
      report: ({ message }) => messageList.push(message),
    });

    visitor.Identifier?.(prepareIdentifier(() => ({ type: 'ExpressionStatement' })));

    return messageList;
  };

  it('tells to use the port, or to create it together with its adapter', () => {
    expect(listMessages('packages/features/src/theme/ui/read-theme.ts')).toEqual([
      'localStorage is used only in packages/adapters/key-value-store. Use the port KeyValueStore; when it does not exist yet, create it together with its adapter.',
    ]);
  });

  it('reports nothing in the adapter', () => {
    expect(listMessages('packages/adapters/key-value-store/src/x.ts')).toEqual([]);
  });

  it('names no package scope, so that another repository can take the file unchanged', () => {
    const source = readFileSync(new URL('web-storage.mjs', import.meta.url), 'utf8');

    expect(source).not.toMatch(/@[a-z][\w-]*\//u);
  });
});
