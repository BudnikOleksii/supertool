import type { FC } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import type { DiaryEntryResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { FoodFormValues } from '../../model/food-form-schema';
import type { EntryFormProps } from './entry-form-props';

import { foodFormSchema } from '../../model/food-form-schema';
import { EntryFormFrame } from '../entry-field/EntryFormFrame';
import { FoodFields } from '../entry-field/FoodFields';

interface Props extends EntryFormProps {
  entry: DiaryEntryResponseDto;
}

export const FoodEntryForm: FC<Props> = ({ entry, inputRef, onSave, ...frameProps }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FoodFormValues>({
    resolver: zodResolver(foodFormSchema),
    defaultValues: { calories: String(entry.calories), name: entry.name ?? '' },
  });

  return (
    <EntryFormFrame
      {...frameProps}
      onSubmit={handleSubmit((values) => {
        onSave({ measure: null, values });
      })}
    >
      <FoodFields register={register} errors={errors} caloriesRef={inputRef} />
    </EntryFormFrame>
  );
};
