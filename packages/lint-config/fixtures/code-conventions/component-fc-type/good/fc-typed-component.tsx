import type { FC } from 'react';

interface ButtonProps {
  label: string;
}

export const Button: FC<ButtonProps> = ({ label }) => <button type="button">{label}</button>;
