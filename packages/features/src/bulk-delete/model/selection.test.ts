import { describe, expect, it } from 'vitest';

import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';

import {
  checkAreAllSelected,
  getVisibleSelection,
  toggleAllVisible,
  toggleSelection,
} from './selection';

const NOTHING_SELECTED = new Set<string>();
const EXTRA_ID = 'extra-id';
const ID_LIST_AT_CAP = Array.from(
  { length: MAX_BULK_DELETE_IDS },
  (_value, index) => `id-${String(index)}`,
);

describe('toggleSelection', () => {
  it('adds an id and takes it out again', () => {
    const { selectedIdSet } = toggleSelection(new Set(['a']), 'b');

    expect([...selectedIdSet]).toEqual(['a', 'b']);
    expect(toggleSelection(selectedIdSet, 'a')).toEqual({
      selectedIdSet: new Set(['b']),
      isOverCap: false,
    });
  });

  it('refuses a new id over the cap but still takes one out', () => {
    const idSetAtCap = new Set(ID_LIST_AT_CAP);
    const [selectedId = ''] = ID_LIST_AT_CAP;

    expect(toggleSelection(idSetAtCap, EXTRA_ID)).toEqual({
      selectedIdSet: idSetAtCap,
      isOverCap: true,
    });
    expect(toggleSelection(idSetAtCap, selectedId).selectedIdSet.has(selectedId)).toBe(false);
  });
});

describe('toggleAllVisible', () => {
  it('selects every visible id, then none', () => {
    const { selectedIdSet, isOverCap } = toggleAllVisible(new Set(['a']), ['a', 'b', 'c']);

    expect(selectedIdSet).toEqual(new Set(['a', 'b', 'c']));
    expect(isOverCap).toBe(false);
    expect(toggleAllVisible(selectedIdSet, ['a', 'b', 'c']).selectedIdSet).toEqual(
      NOTHING_SELECTED,
    );
  });

  it('stops at the cap and says so', () => {
    expect(toggleAllVisible(NOTHING_SELECTED, [...ID_LIST_AT_CAP, EXTRA_ID])).toEqual({
      selectedIdSet: new Set(ID_LIST_AT_CAP),
      isOverCap: true,
    });
  });

  it('fills the cap exactly without a warning', () => {
    expect(toggleAllVisible(NOTHING_SELECTED, ID_LIST_AT_CAP).isOverCap).toBe(false);
  });
});

describe('checkAreAllSelected', () => {
  it('needs at least one visible id', () => {
    expect(checkAreAllSelected([], new Set(['a']))).toBe(false);
    expect(checkAreAllSelected(['a', 'b'], new Set(['a']))).toBe(false);
    expect(checkAreAllSelected(['a'], new Set(['a', 'b']))).toBe(true);
  });
});

describe('getVisibleSelection', () => {
  it('drops the ids that are not in the list any more', () => {
    expect(getVisibleSelection(new Set(['a', 'gone']), ['a', 'b'])).toEqual(new Set(['a']));
  });
});
