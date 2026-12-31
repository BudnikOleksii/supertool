import type { DiaryWeekDayResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { compareWithLimit } from '@supertool/entities/src/diary-day/model/compare-with-limit';

const NO_ENTRIES = 0;

interface DayState {
  isInProgress: boolean;
  limitState: { key: 'notRecorded' | 'none' | 'within' } | { key: 'over'; calories: number } | null;
}

export const getDayState = ({
  isOpen,
  isToday,
  entryCount,
  calories,
  dailyLimit,
}: DiaryWeekDayResponseDto): DayState => {
  if (!isOpen) {
    return { isInProgress: false, limitState: null };
  }

  const comparison = compareWithLimit(calories, dailyLimit);

  if (comparison.status === 'over') {
    return {
      isInProgress: isToday,
      limitState: { key: 'over', calories: comparison.difference },
    };
  }

  if (isToday) {
    return { isInProgress: true, limitState: null };
  }

  return {
    isInProgress: false,
    limitState: { key: entryCount === NO_ENTRIES ? 'notRecorded' : comparison.status },
  };
};
