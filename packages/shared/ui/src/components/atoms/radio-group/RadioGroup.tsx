'use client';

import type { ComponentPropsWithoutRef, FC, Ref } from 'react';

import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { RadioGroup as RadioGroupPrimitive } from '@base-ui/react/radio-group';
import { useRender } from '@base-ui/react/use-render';

import { prepareAsChildProps } from '../../../lib/prepare-as-child-props';
import { cn } from '../../../lib/utils';
import styles from './RadioGroup.module.scss';

type Orientation = 'horizontal' | 'vertical';

export interface RadioGroupProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'defaultValue' | 'dir'
> {
  asChild?: boolean;
  name?: string | undefined;
  required?: boolean | undefined;
  disabled?: boolean | undefined;
  dir?: 'ltr' | 'rtl' | undefined;
  orientation?: Orientation | undefined;
  loop?: boolean | undefined;
  defaultValue?: string | undefined;
  value?: string | null | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  ref?: Ref<HTMLDivElement>;
}

export const RadioGroup: FC<RadioGroupProps> = ({
  asChild = false,
  children,
  className,
  loop: _loop,
  onValueChange,
  orientation,
  ref,
  value,
  ...props
}) => {
  const handleValueChange = (nextValue: string | null): void => {
    if (nextValue !== null) {
      onValueChange?.(nextValue);
    }
  };

  return (
    <RadioGroupPrimitive<string | null>
      ref={ref}
      data-slot="radio-group"
      aria-orientation={orientation}
      data-orientation={orientation}
      className={cn(styles.root, className)}
      {...props}
      value={value}
      onValueChange={handleValueChange}
      {...prepareAsChildProps(asChild, children)}
    />
  );
};

export interface RadioGroupItemProps extends Omit<
  ComponentPropsWithoutRef<'button'>,
  'value' | 'name' | 'checked'
> {
  asChild?: boolean;
  value: string;
  checked?: boolean | undefined;
  required?: boolean | undefined;
  ref?: Ref<HTMLButtonElement>;
}

export const RadioGroupItem: FC<RadioGroupItemProps> = ({
  asChild = false,
  checked: _checked,
  children,
  className,
  disabled,
  id,
  ref,
  required,
  value,
  ...props
}) => {
  const { render, children: content } = prepareAsChildProps(asChild, children);
  const element = useRender({
    defaultTagName: 'button',
    render,
    props: { type: 'button', ...props },
  });

  return (
    <RadioPrimitive.Root
      ref={ref}
      data-slot="radio-group-item"
      className={cn(styles.item, className)}
      disabled={disabled}
      id={id}
      required={required}
      value={value}
      render={element}
      nativeButton={render === undefined}
    >
      {content}
    </RadioPrimitive.Root>
  );
};
