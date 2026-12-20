'use client';

import type { ComponentPropsWithoutRef, FC, Ref } from 'react';

import { Separator as SeparatorPrimitive } from '@base-ui/react/separator';

import { prepareAsChildProps } from '../../../lib/prepare-as-child-props';
import { cn } from '../../../lib/utils';
import styles from './Separator.module.scss';

export interface SeparatorProps extends ComponentPropsWithoutRef<'div'> {
  orientation?: 'horizontal' | 'vertical';
  decorative?: boolean;
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export const Separator: FC<SeparatorProps> = ({
  className,
  orientation = 'horizontal',
  decorative = true,
  asChild = false,
  children,
  ref,
  ...props
}) => (
  <SeparatorPrimitive
    ref={ref}
    data-slot="separator"
    orientation={orientation}
    role={decorative ? 'none' : 'separator'}
    aria-orientation={!decorative && orientation === 'vertical' ? orientation : undefined}
    className={cn(styles.separator, className)}
    {...props}
    {...prepareAsChildProps(asChild, children)}
  />
);
