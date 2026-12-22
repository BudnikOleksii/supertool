const MAIN_LIST_INDEX = 0;
const SUBCATEGORY_LIST_INDEX = 1;
const FIRST_INDEX = 0;
const LAST_INDEX = -1;
const STEP = 1;

export const OPTION_SELECTOR = '[role="option"]';

export const LISTBOX_SELECTOR = '[role="listbox"]';

export interface KeyFocusContext {
  panelElement: HTMLElement;
  activeCategoryId: string | null;
}

const getOptionInSameList = (key: string, option: HTMLElement): HTMLElement | undefined => {
  const listbox = option.closest(LISTBOX_SELECTOR);
  const optionList = [...(listbox?.querySelectorAll<HTMLElement>(OPTION_SELECTOR) ?? [])];
  const currentIndex = optionList.indexOf(option);

  const targetByKey: Record<string, HTMLElement | undefined> = {
    ArrowDown: optionList[currentIndex + STEP] ?? optionList.at(FIRST_INDEX),
    ArrowUp: optionList.at(currentIndex - STEP),
    Home: optionList.at(FIRST_INDEX),
    End: optionList.at(LAST_INDEX),
  };

  return targetByKey[key];
};

const getOptionInOtherList = (
  key: string,
  option: HTMLElement,
  { panelElement, activeCategoryId }: KeyFocusContext,
): HTMLElement | null | undefined => {
  const listbox = option.closest(LISTBOX_SELECTOR);
  const listboxList = panelElement.querySelectorAll(LISTBOX_SELECTOR);
  const mainListbox = listboxList[MAIN_LIST_INDEX];
  const subcategoryListbox = listboxList[SUBCATEGORY_LIST_INDEX];

  if (key === 'ArrowRight' && listbox === mainListbox) {
    return subcategoryListbox?.querySelector<HTMLElement>(OPTION_SELECTOR);
  }

  if (key === 'ArrowLeft' && listbox === subcategoryListbox) {
    return mainListbox?.querySelector<HTMLElement>(`[data-category-id="${activeCategoryId}"]`);
  }

  return undefined;
};

export const getKeyFocusTarget = (
  key: string,
  option: HTMLElement,
  context: KeyFocusContext,
): HTMLElement | null =>
  getOptionInSameList(key, option) ?? getOptionInOtherList(key, option, context) ?? null;
