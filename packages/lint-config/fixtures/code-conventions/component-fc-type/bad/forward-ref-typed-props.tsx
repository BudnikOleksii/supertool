import type { ForwardedRef } from 'react';

import { forwardRef } from 'react';

interface FieldProps {
  label: string;
}

export const Field = forwardRef(({ label }: FieldProps, ref: ForwardedRef<HTMLInputElement>) => (
  <input ref={ref} aria-label={label} />
));
