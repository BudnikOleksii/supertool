import type { ComponentPropsWithoutRef, CSSProperties, FC, Ref } from 'react';

import { useRender } from '@base-ui/react/use-render';

import { prepareAsChildProps } from '../lib/prepare-as-child-props';
import { cn } from '../lib/utils';
import styles from './AspectRatio.module.scss';

const WIDESCREEN_WIDTH = 16;
const WIDESCREEN_HEIGHT = 9;
const DEFAULT_ASPECT_RATIO = WIDESCREEN_WIDTH / WIDESCREEN_HEIGHT;
const RATIO_LOWER_BOUND = 0;

const normalizeRatio = (ratio: number): number =>
  Number.isFinite(ratio) && ratio > RATIO_LOWER_BOUND ? ratio : DEFAULT_ASPECT_RATIO;

export interface AspectRatioProps extends ComponentPropsWithoutRef<'div'> {
  ratio?: number;
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export const AspectRatio: FC<AspectRatioProps> = ({
  className,
  ratio = DEFAULT_ASPECT_RATIO,
  style,
  asChild = false,
  children,
  ref,
  ...props
}) => {
  const ratioStyle: CSSProperties & Record<`--${string}`, string> = {
    '--aspect-ratio': String(normalizeRatio(ratio)),
    ...style,
  };
  const { render, children: content } = prepareAsChildProps(asChild, children);

  return useRender({
    render,
    ref,
    props: {
      'data-slot': 'aspect-ratio',
      className: cn(styles.root, className),
      style: ratioStyle,
      ...props,
      children: content,
    },
  });
};
