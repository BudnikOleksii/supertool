import type { ForwardedRef } from 'react';

import * as React from 'react';

interface FieldProps {
  label: string;
}

export const Field = React.memo(
  React.forwardRef(function Field({ label }: FieldProps, ref: ForwardedRef<HTMLInputElement>) {
    return <input ref={ref} aria-label={label} />;
  }),
);
