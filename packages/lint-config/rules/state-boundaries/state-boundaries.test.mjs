import { describe, expect, it } from 'vitest';

import { checkIsEffectorSpecifier } from './no-effector.mjs';
import { checkIsStoreLocation } from './segment-store.mjs';

describe('checkIsEffectorSpecifier', () => {
  it('matches effector, its effector-* packages, @effector/* and their subpaths', () => {
    ['effector', 'effector-react', 'effector/compat', '@effector/reflect'].forEach((specifier) => {
      expect(checkIsEffectorSpecifier(specifier)).toBe(true);
    });
  });

  it('does not match other packages', () => {
    ['zustand', 'side-effector', 'effectors-x/'.slice(0, -1)].forEach((specifier) => {
      expect(checkIsEffectorSpecifier(specifier)).toBe(false);
    });
  });
});

describe('checkIsStoreLocation', () => {
  it('allows the model segment of a feature slice, at any depth', () => {
    expect(checkIsStoreLocation('packages/features/src/a/model/store.ts')).toBe(true);
    expect(checkIsStoreLocation('packages/features/src/a/model/b/store.ts')).toBe(true);
  });

  it('rejects every other place', () => {
    [
      'packages/features/src/a/ui/store.ts',
      'packages/entities/src/a/model/store.ts',
      'packages/widgets/src/a/model/store.ts',
      'packages/app-shell/src/store.ts',
      'apps/money-tracker/src/store.ts',
    ].forEach((path) => {
      expect(checkIsStoreLocation(path)).toBe(false);
    });
  });
});
