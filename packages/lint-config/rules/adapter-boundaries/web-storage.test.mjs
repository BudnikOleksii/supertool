import { describe, expect, it } from 'vitest';

import { checkIsStorageReference } from './web-storage.mjs';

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
