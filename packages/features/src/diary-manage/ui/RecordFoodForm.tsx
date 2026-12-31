'use client';

import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';

import type { RecordFoodAction } from '../api/create-record-food-action';
import type { FoodFormValues } from '../model/food-form-schema';
import type { ShownDay } from '../model/shown-day';

import { buildDayHref } from '../model/build-day-href';
import { foodFormSchema } from '../model/food-form-schema';
import { ChangeError } from './change-error/ChangeError';
import { useDiaryChange } from './change-error/use-diary-change';
import { FoodFields } from './entry-field/FoodFields';
import styles from './RecordFoodForm.module.scss';

const EMPTY_VALUES: FoodFormValues = { calories: '', name: '' };

interface Props {
  shownDay: ShownDay;
  recordAction: RecordFoodAction;
}

export const RecordFoodForm: FC<Props> = ({ shownDay, recordAction }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<FoodFormValues>({
    resolver: zodResolver(foodFormSchema),
    defaultValues: EMPTY_VALUES,
  });
  const { errorCode, isPending, requestChange } = useDiaryChange({
    onChanged: (isDayOver) => {
      setFocus('calories');
      reset();

      if (isDayOver) {
        router.replace(buildDayHref(shownDay.date), { scroll: false });
      }
    },
  });
  const submitRef = useFocusAfterPending(isPending);

  const handleRecord = (values: FoodFormValues): void => {
    requestChange(async () => recordAction({ values, shownDay }));
  };

  return (
    <form
      onSubmit={handleSubmit(handleRecord)}
      className={styles.form}
      aria-label={translate('recordTitle')}
      noValidate
    >
      <div className={styles.fields}>
        <FoodFields register={register} errors={errors} />
      </div>
      <ChangeError code={errorCode} />
      <Button ref={submitRef} type="submit" className={styles.submit} disabled={isPending}>
        {translate('record')}
      </Button>
    </form>
  );
};
