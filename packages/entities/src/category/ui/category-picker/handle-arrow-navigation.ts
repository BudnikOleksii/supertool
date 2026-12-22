import type { KeyboardEvent } from 'react';

const MAIN_LIST_INDEX = 0;
const SUBCATEGORY_LIST_INDEX = 1;

interface ArrowNavigationContext {
  pickerElement: HTMLDivElement;
  activeCategoryId: string | null;
  onActivateCategory: (id: string) => void;
}

const getVerticalSibling = (key: string, target: HTMLElement): HTMLElement | null => {
  const sibling = key === 'ArrowDown' ? target.nextElementSibling : target.previousElementSibling;

  return sibling instanceof HTMLElement ? sibling : null;
};

const getLateralFocusTarget = (
  key: string,
  target: HTMLElement,
  context: ArrowNavigationContext,
): HTMLElement | null => {
  const currentListbox = target.closest('[role="listbox"]');
  const listboxList = context.pickerElement.querySelectorAll<HTMLElement>('[role="listbox"]');

  if (key === 'ArrowRight' && currentListbox === listboxList[MAIN_LIST_INDEX]) {
    return (
      listboxList[SUBCATEGORY_LIST_INDEX]?.querySelector<HTMLElement>('[role="option"]') ?? null
    );
  }

  if (key === 'ArrowLeft' && currentListbox === listboxList[SUBCATEGORY_LIST_INDEX]) {
    const selector =
      context.activeCategoryId === null
        ? '[role="option"]'
        : `[data-category-id="${context.activeCategoryId}"]`;

    return listboxList[MAIN_LIST_INDEX]?.querySelector<HTMLElement>(selector) ?? null;
  }

  return null;
};

const getArrowFocusTarget = (
  key: string,
  target: HTMLElement,
  context: ArrowNavigationContext,
): HTMLElement | null =>
  key === 'ArrowDown' || key === 'ArrowUp'
    ? getVerticalSibling(key, target)
    : getLateralFocusTarget(key, target, context);

export const handleArrowNavigation = (
  event: KeyboardEvent,
  context: ArrowNavigationContext,
): void => {
  if (!(event.target instanceof HTMLElement) || event.target.getAttribute('role') !== 'option') {
    return;
  }

  const focusTarget = getArrowFocusTarget(event.key, event.target, context);

  if (focusTarget === null) {
    return;
  }

  event.preventDefault();
  focusTarget.focus();

  if (focusTarget.dataset.categoryId !== undefined) {
    context.onActivateCategory(focusTarget.dataset.categoryId);
  }
};
