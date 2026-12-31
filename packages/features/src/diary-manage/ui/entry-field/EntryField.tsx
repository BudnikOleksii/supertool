import type { ComponentProps, FC } from 'react';

import { useId } from 'react';

import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';

interface Props extends Omit<ComponentProps<typeof Input>, 'id' | 'error'> {
  label: string;
  errorMessage: string | undefined;
}

export const EntryField: FC<Props> = ({ label, errorMessage, ...inputProps }) => {
  const id = useId();
  const errorId = `${id}-error`;
  const isInvalid = errorMessage !== undefined;

  return (
    <Field>
      <FieldLabel htmlFor={id}>
        <FieldTitle>{label}</FieldTitle>
      </FieldLabel>
      <FieldContent>
        <Input
          {...inputProps}
          id={id}
          autoComplete="off"
          error={isInvalid}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
        />
      </FieldContent>
      {isInvalid && <FieldError id={errorId} errors={[{ message: errorMessage }]} />}
    </Field>
  );
};
