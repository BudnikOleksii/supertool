import { describe, expect, it } from 'vitest';

import { getAccordionNavigationTarget } from './get-accordion-navigation-target';

const MIDDLE_INDEX = 1;

const prepareRoot = () => {
  const root = document.createElement('div');
  root.dataset.slot = 'accordion';
  const triggerList = ['first', 'second', 'third'].map((name) => {
    const trigger = document.createElement('button');
    trigger.dataset.slot = 'accordion-trigger';
    trigger.textContent = name;
    root.append(trigger);

    return trigger;
  });

  return { root, triggerList };
};

describe('getAccordionNavigationTarget', () => {
  it.each([
    { key: 'ArrowRight', dir: 'ltr', expected: 'third' },
    { key: 'ArrowLeft', dir: 'ltr', expected: 'first' },
    { key: 'ArrowRight', dir: 'rtl', expected: 'first' },
    { key: 'ArrowLeft', dir: 'rtl', expected: 'third' },
    { key: 'ArrowDown', dir: 'ltr', expected: null },
  ] as const)('moves with $key in a horizontal $dir accordion', ({ key, dir, expected }) => {
    const { root, triggerList } = prepareRoot();

    const target = getAccordionNavigationTarget({
      root,
      current: triggerList[MIDDLE_INDEX] ?? root,
      key,
      orientation: 'horizontal',
      dir,
    });

    expect(target?.textContent ?? null).toBe(expected);
  });

  it('skips disabled triggers', () => {
    const { root, triggerList } = prepareRoot();
    const [first, second] = triggerList;
    if (second) {
      second.disabled = true;
    }

    const target = getAccordionNavigationTarget({
      root,
      current: first ?? root,
      key: 'ArrowDown',
      orientation: 'vertical',
      dir: 'ltr',
    });

    expect(target?.textContent).toBe('third');
  });
});
