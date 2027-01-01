import type { FC, ReactNode } from 'react';

import { useId } from 'react';

import { Field, FieldContent, FieldError, FieldLabel } from '@supertool/ui/src/field/Field';

interface ControlProps {
  id: string;
  error: boolean;
  'aria-describedby': string | undefined;
}

interface Props {
  label: string;
  errorMessage: string | undefined;
  className?: string | undefined;
  renderControl: (props: ControlProps) => ReactNode;
}

export const LabelledField: FC<Props> = ({ label, errorMessage, className, renderControl }) => {
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = Boolean(errorMessage);

  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <FieldContent>
        {renderControl({
          id,
          error: hasError,
          'aria-describedby': hasError ? errorId : undefined,
        })}
      </FieldContent>
      {hasError && <FieldError id={errorId} errors={[{ message: errorMessage ?? '' }]} />}
    </Field>
  );
};
