import { MAX_BULK_DELETE_IDS } from '@supertool/config/src/api-limits/transaction-bulk';

const EMPTY_LIST_LENGTH = 0;
const SELECTION_START = 0;

interface SelectionChange {
  selectedIdSet: ReadonlySet<string>;
  isOverCap: boolean;
}

export const checkAreAllSelected = (
  visibleIdList: string[],
  selectedIdSet: ReadonlySet<string>,
): boolean =>
  visibleIdList.length > EMPTY_LIST_LENGTH && visibleIdList.every((id) => selectedIdSet.has(id));

export const getVisibleSelection = (
  selectedIdSet: ReadonlySet<string>,
  visibleIdList: string[],
): ReadonlySet<string> => new Set(visibleIdList.filter((id) => selectedIdSet.has(id)));

const removeFromSelection = (
  selectedIdSet: ReadonlySet<string>,
  idList: string[],
): SelectionChange => {
  const removedIdSet = new Set(idList);

  return {
    selectedIdSet: new Set([...selectedIdSet].filter((id) => !removedIdSet.has(id))),
    isOverCap: false,
  };
};

const addToSelection = (selectedIdSet: ReadonlySet<string>, idList: string[]): SelectionChange => {
  const nextIdList = [...new Set([...selectedIdSet, ...idList])];

  return {
    selectedIdSet: new Set(nextIdList.slice(SELECTION_START, MAX_BULK_DELETE_IDS)),
    isOverCap: nextIdList.length > MAX_BULK_DELETE_IDS,
  };
};

export const toggleSelection = (selectedIdSet: ReadonlySet<string>, id: string): SelectionChange =>
  selectedIdSet.has(id)
    ? removeFromSelection(selectedIdSet, [id])
    : addToSelection(selectedIdSet, [id]);

export const toggleAllVisible = (
  selectedIdSet: ReadonlySet<string>,
  visibleIdList: string[],
): SelectionChange =>
  checkAreAllSelected(visibleIdList, selectedIdSet)
    ? removeFromSelection(selectedIdSet, visibleIdList)
    : addToSelection(selectedIdSet, visibleIdList);
