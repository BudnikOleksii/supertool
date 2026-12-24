import type { FC } from 'react';

import { Input } from '@supertool/ui/src/input/Input';

import { useDateDraft } from './use-date-draft';

interface Props {
  label: string;
  value: string;
  min: string;
  max: string;
  onValueChange: (value: string | undefined) => void;
}

export const DateField: FC<Props> = ({ label, value, min, max, onValueChange }) => {
  const { shownValue, handleChange, handleBlur } = useDateDraft({ value, min, max, onValueChange });

  return (
    <Input
      type="date"
      value={shownValue}
      min={min}
      max={max}
      onChange={handleChange}
      onBlur={handleBlur}
      aria-label={label}
    />
  );
};
