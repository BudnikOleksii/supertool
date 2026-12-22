'use client';

import type { ComponentPropsWithoutRef, FC, Ref } from 'react';

import { Avatar as AvatarPrimitive } from '@base-ui/react/avatar';

import { prepareAsChildProps } from '../../../lib/prepare-as-child-props';
import { cn } from '../../../lib/utils';
import styles from './Avatar.module.scss';

type AvatarSize = 'default' | 'sm' | 'lg';

export interface AvatarProps extends ComponentPropsWithoutRef<'span'> {
  size?: AvatarSize;
  asChild?: boolean;
  ref?: Ref<HTMLSpanElement>;
}

export const Avatar: FC<AvatarProps> = ({
  className,
  size = 'default',
  asChild = false,
  children,
  ref,
  ...props
}) => (
  <AvatarPrimitive.Root
    ref={ref}
    data-slot="avatar"
    className={cn(styles.root, size === 'sm' && styles.sm, size === 'lg' && styles.lg, className)}
    {...props}
    {...prepareAsChildProps(asChild, children)}
  />
);

export interface AvatarImageProps extends ComponentPropsWithoutRef<'img'> {
  onLoadingStatusChange?: AvatarPrimitive.Image.Props['onLoadingStatusChange'];
  asChild?: boolean;
  ref?: Ref<HTMLImageElement>;
}

export const AvatarImage: FC<AvatarImageProps> = ({
  className,
  asChild = false,
  children,
  ref,
  ...props
}) => (
  <AvatarPrimitive.Image
    ref={ref}
    data-slot="avatar-image"
    className={cn(styles.image, className)}
    {...props}
    {...prepareAsChildProps(asChild, children)}
  />
);

export interface AvatarFallbackProps extends ComponentPropsWithoutRef<'span'> {
  delayMs?: number;
  asChild?: boolean;
  ref?: Ref<HTMLSpanElement>;
}

export const AvatarFallback: FC<AvatarFallbackProps> = ({
  className,
  delayMs,
  asChild = false,
  children,
  ref,
  ...props
}) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    data-slot="avatar-fallback"
    delay={delayMs}
    className={cn(styles.fallback, className)}
    {...props}
    {...prepareAsChildProps(asChild, children)}
  />
);
