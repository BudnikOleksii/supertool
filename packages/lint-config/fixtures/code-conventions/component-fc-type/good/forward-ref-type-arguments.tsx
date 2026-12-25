import { forwardRef } from 'react';

interface FieldProps {
  label: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(({ label }: FieldProps, ref) => (
  <input ref={ref} aria-label={label} />
));
