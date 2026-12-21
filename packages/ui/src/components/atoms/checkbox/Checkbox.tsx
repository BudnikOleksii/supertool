'use client';

import type { ComponentPropsWithoutRef, FC, Ref } from 'react';

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import { useRender } from '@base-ui/react/use-render';
import { useState } from 'react';

import { prepareAsChildProps } from '../../../lib/prepare-as-child-props';
import { cn } from '../../../lib/utils';
import styles from './Checkbox.module.scss';

type CheckedState = boolean | 'indeterminate';

export interface CheckboxProps extends Omit<
  ComponentPropsWithoutRef<'button'>,
  'checked' | 'defaultChecked'
> {
  asChild?: boolean;
  checked?: CheckedState | undefined;
  defaultChecked?: CheckedState | undefined;
  required?: boolean | undefined;
  onCheckedChange?: ((checked: CheckedState) => void) | undefined;
  error?: boolean | undefined;
  ref?: Ref<HTMLButtonElement>;
}

export const Checkbox: FC<CheckboxProps> = ({
  asChild = false,
  checked,
  children,
  className,
  defaultChecked,
  disabled,
  error,
  form,
  id,
  name,
  onCheckedChange,
  ref,
  required,
  value,
  ...props
}) => {
  const { render } = prepareAsChildProps(asChild, children);
  const element = useRender({
    defaultTagName: 'button',
    render,
    props: { type: 'button', ...props },
  });
  const [isDefaultIndeterminate, setIsDefaultIndeterminate] = useState(
    defaultChecked === 'indeterminate',
  );
  const isIndeterminate =
    checked === undefined ? isDefaultIndeterminate : checked === 'indeterminate';

  const handleCheckedChange = (nextChecked: boolean): void => {
    setIsDefaultIndeterminate(false);
    onCheckedChange?.(nextChecked);
  };

  return (
    <CheckboxPrimitive.Root
      ref={ref}
      data-slot="checkbox"
      aria-invalid={error || undefined}
      className={cn(styles.root, error && styles.error, className)}
      checked={checked === undefined ? undefined : checked === true}
      defaultChecked={defaultChecked === true}
      indeterminate={isIndeterminate}
      onCheckedChange={handleCheckedChange}
      disabled={disabled}
      form={form}
      id={id}
      name={name}
      required={required}
      value={value === undefined ? undefined : String(value)}
      render={element}
      nativeButton={render === undefined}
    >
      <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className={styles.indicator}>
        <svg
          width="10"
          height="2"
          viewBox="0 0 10 2"
          fill="none"
          aria-hidden
          className={styles.indeterminateIcon}
        >
          <path d="M1 1h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <svg
          width="10"
          height="8"
          viewBox="0 0 10 8"
          fill="none"
          aria-hidden
          className={styles.checkIcon}
        >
          <path
            d="M1 4l3 3 5-6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
};
