import { describe, expect, it } from 'vitest';

import { checkIsPrivateFile, getReaction } from './hook-reactions.mjs';

const identifier = (name) => ({ type: 'Identifier', name });
const member = (object, name) => ({
  type: 'MemberExpression',
  object,
  property: identifier(name),
  computed: false,
});
const call = (callee) => ({ type: 'CallExpression', callee, arguments: [] });
const BINDINGS = {
  routerNameSet: new Set(['router']),
  routerMethodNameSet: new Set(['push']),
  reactionNameSet: new Set(['toast', 'redirect']),
};

describe('checkIsPrivateFile', () => {
  it('is true only below a directory inside a segment', () => {
    expect(checkIsPrivateFile('packages/features/src/a/ui/b/use-b.ts')).toBe(true);
    expect(checkIsPrivateFile('packages/features/src/a/ui/use-b.ts')).toBe(false);
    expect(checkIsPrivateFile('apps/money-tracker/src/a/b/use-b.ts')).toBe(false);
  });
});

describe('getReaction', () => {
  it('finds navigation through the router, a destructured router method and redirect', () => {
    expect(
      getReaction({ node: call(member(identifier('router'), 'push')), bindings: BINDINGS }),
    ).toBe('router.push()');
    expect(getReaction({ node: call(identifier('push')), bindings: BINDINGS })).toBe('push()');
    expect(getReaction({ node: call(identifier('redirect')), bindings: BINDINGS })).toBe(
      'redirect()',
    );
  });

  it('finds a toast, an alert and an assignment to location', () => {
    expect(
      getReaction({ node: call(member(identifier('toast'), 'success')), bindings: BINDINGS }),
    ).toBe('toast.success()');
    expect(
      getReaction({ node: call(member(identifier('window'), 'alert')), bindings: BINDINGS }),
    ).toBe('alert()');
    expect(
      getReaction({
        node: {
          type: 'AssignmentExpression',
          left: member(member(identifier('window'), 'location'), 'href'),
        },
        bindings: BINDINGS,
      }),
    ).toBe('an assignment to location');
  });

  it('ignores callbacks and unrelated calls', () => {
    expect(
      getReaction({ node: call(identifier('onSuccess')), bindings: BINDINGS }),
    ).toBeUndefined();
    expect(
      getReaction({ node: call(member(identifier('list'), 'push')), bindings: BINDINGS }),
    ).toBeUndefined();
  });
});
