const NOT_FOUND_INDEX = -1;
const STEP = 1;
const SINGLE_CHARACTER_COUNT = 1;

interface FindTypeaheadIndexParams {
  labelList: string[];
  query: string;
  currentIndex: number;
}

const normalizeLabel = (label: string): string => label.trim().toLocaleLowerCase();

const findIndexFrom = (labelList: string[], prefix: string, startIndex: number): number => {
  const checkMatches = (label: string): boolean => normalizeLabel(label).startsWith(prefix);
  const indexAfterStart = labelList.findIndex(
    (label, index) => index >= startIndex && checkMatches(label),
  );

  return indexAfterStart === NOT_FOUND_INDEX ? labelList.findIndex(checkMatches) : indexAfterStart;
};

export const findTypeaheadIndex = ({
  labelList,
  query,
  currentIndex,
}: FindTypeaheadIndexParams): number => {
  const prefix = query.toLocaleLowerCase();
  const distinctCharacterList = [...new Set(prefix)];
  const [firstCharacter = ''] = distinctCharacterList;

  if (prefix.length > SINGLE_CHARACTER_COUNT) {
    const fullMatchIndex = findIndexFrom(labelList, prefix, currentIndex);

    if (
      fullMatchIndex !== NOT_FOUND_INDEX ||
      distinctCharacterList.length > SINGLE_CHARACTER_COUNT
    ) {
      return fullMatchIndex;
    }
  }

  return findIndexFrom(labelList, firstCharacter, currentIndex + STEP);
};
