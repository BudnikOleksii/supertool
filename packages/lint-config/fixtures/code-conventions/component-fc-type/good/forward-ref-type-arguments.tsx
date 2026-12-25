import { forwardRef } from 'react';

interface FieldProps {
  label: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(({ label }, ref) => (
  <input ref={ref} aria-label={label} />
));
