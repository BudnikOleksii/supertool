import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import type { RecordFoodAction } from '../../api/create-record-food-action';
import type { FoodFormValues } from '../../model/food-form-schema';
import type { ShownDay } from '../../model/shown-day';
import type { RecordProps } from './record-props';

import { foodFormSchema } from '../../model/food-form-schema';
import { FoodFields } from '../entry-field/FoodFields';
import styles from './FoodForm.module.scss';
import { RecordFormFrame } from './RecordFormFrame';

const EMPTY_VALUES: FoodFormValues = { calories: '', name: '' };

interface Props extends RecordProps {
  shownDay: ShownDay;
  recordAction: RecordFoodAction;
}

export const FoodForm: FC<Props> = ({ shownDay, recordAction, onRecord, ...frameProps }) => {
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

  const handleRecord = (values: FoodFormValues): void => {
    onRecord({
      request: async () => recordAction({ values, shownDay }),
      onRecorded: () => {
        setFocus('calories');
        reset();
      },
    });
  };

  return (
    <RecordFormFrame {...frameProps} onSubmit={handleSubmit(handleRecord)}>
      <div className={styles.fields}>
        <FoodFields register={register} errors={errors} />
      </div>
    </RecordFormFrame>
  );
};
