'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { buildDayHref } from '@supertool/entities/src/diary-day/model/build-day-href';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { RadioGroup, RadioGroupItem } from '@supertool/ui/src/radio-group/RadioGroup';

import type { RecordDishAction } from '../api/create-record-dish-action';
import type { RecordFoodAction } from '../api/create-record-food-action';
import type { RecordNewDishAction } from '../api/create-record-new-dish-action';
import type { ShownDay } from '../model/shown-day';
import type { RecordProps } from './record-food-form/record-props';

import { getRecordErrorKey } from '../model/get-record-error-key';
import { useDiaryChange } from './change-error/use-diary-change';
import { DishEntryForm } from './record-food-form/DishEntryForm';
import { FoodForm } from './record-food-form/FoodForm';
import { NewDishForm } from './record-food-form/NewDishForm';
import { RECORD_WAY, RECORD_WAY_LIST } from './record-food-form/record-way';
import { useRecordWay } from './record-food-form/use-record-way';
import styles from './RecordFoodForm.module.scss';

const EMPTY_LENGTH = 0;

interface Props {
  dishList: DishResponseDto[];
  shownDay: ShownDay;
  recordFoodAction: RecordFoodAction;
  recordDishAction: RecordDishAction;
  recordNewDishAction: RecordNewDishAction;
}

export const RecordFoodForm: FC<Props> = ({
  dishList,
  shownDay,
  recordFoodAction,
  recordDishAction,
  recordNewDishAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const router = useRouter();
  const { errorCode, isPending, clearError, requestChange } = useDiaryChange();
  const {
    way,
    dishFormStart,
    availableDishList,
    isFailedDishStored,
    setFailedDishId,
    forgetStoredDish,
    chooseWay,
    openEmptyDishForm,
    openFormOfStoredDish,
  } = useRecordWay(dishList);

  const handleRecord: RecordProps['onRecord'] = ({ dishId, request, onRecorded, onFailed }) => {
    requestChange({
      request,
      onChanged: (isDayOver) => {
        forgetStoredDish();
        onRecorded();

        if (isDayOver) {
          router.replace(buildDayHref(shownDay.date), { scroll: false });
        }
      },
      onFailed: (failure) => {
        setFailedDishId(failure.storedDish?.id ?? dishId ?? null);

        if (failure.code === ErrorCode.NotFound) {
          forgetStoredDish();
        }

        onFailed?.(failure);
      },
    });
  };

  const handleWayChange = (value: string): void => {
    const nextWay = RECORD_WAY_LIST.find((item) => item === value);

    if (nextWay !== undefined) {
      clearError();
      chooseWay(nextWay);
    }
  };

  const recordProps: RecordProps = {
    isPending,
    errorKey: getRecordErrorKey({ errorCode, isDishStored: isFailedDishStored }),
    onRecord: handleRecord,
  };
  const isDishWayShown = availableDishList.length > EMPTY_LENGTH || way === RECORD_WAY.dish;
  const wayList = RECORD_WAY_LIST.filter((item) => isDishWayShown || item !== RECORD_WAY.dish);

  return (
    <div className={styles.container}>
      <RadioGroup
        value={way}
        onValueChange={handleWayChange}
        disabled={isPending}
        aria-label={translate('wayLabel')}
      >
        {wayList.map((item) => (
          <RadioGroupItem key={item} value={item} className={styles.way}>
            {translate(`way.${item}`)}
          </RadioGroupItem>
        ))}
      </RadioGroup>
      {way === RECORD_WAY.dish && (
        <DishEntryForm
          {...recordProps}
          dishList={availableDishList}
          start={dishFormStart}
          shownDay={shownDay}
          recordAction={recordDishAction}
        />
      )}
      {way === RECORD_WAY.newDish && (
        <NewDishForm
          {...recordProps}
          shownDay={shownDay}
          recordAction={recordNewDishAction}
          onNewDishRecorded={openEmptyDishForm}
          onOnlyDishStored={openFormOfStoredDish}
        />
      )}
      {way === RECORD_WAY.food && (
        <FoodForm {...recordProps} shownDay={shownDay} recordAction={recordFoodAction} />
      )}
    </div>
  );
};
