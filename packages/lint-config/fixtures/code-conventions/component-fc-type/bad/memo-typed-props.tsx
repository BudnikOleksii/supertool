import { memo } from 'react';

interface ButtonProps {
  label: string;
}

export const Button = memo((props: ButtonProps) => <button type="button">{props.label}</button>);
