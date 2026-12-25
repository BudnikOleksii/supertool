import type { FC } from 'react';

import { memo } from 'react';

interface ButtonProps {
  label: string;
}

export const Button: FC<ButtonProps> = memo(({ label }) => <button type="button">{label}</button>);
