import type { AnchorHTMLAttributes, FC, HTMLAttributes, Ref } from 'react';

import { useRender } from '@base-ui/react/use-render';
import { ChevronRight, MoreHorizontal } from 'lucide-react';

import { prepareAsChildProps } from '../lib/prepare-as-child-props';
import { cn } from '../lib/utils';
import styles from './Breadcrumb.module.scss';

const ICON_SIZE = 16;

export const Breadcrumb: FC<HTMLAttributes<HTMLElement>> = ({ className, ...props }) => (
  <nav
    data-slot="breadcrumb"
    aria-label="Breadcrumb"
    className={cn(styles.root, className)}
    {...props}
  />
);

export const BreadcrumbList: FC<HTMLAttributes<HTMLOListElement>> = ({ className, ...props }) => (
  <ol data-slot="breadcrumb-list" className={cn(styles.list, className)} {...props} />
);

export const BreadcrumbItem: FC<HTMLAttributes<HTMLLIElement>> = ({ className, ...props }) => (
  <li data-slot="breadcrumb-item" className={cn(styles.item, className)} {...props} />
);

interface BreadcrumbLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  ref?: Ref<HTMLAnchorElement>;
  asChild?: boolean;
}

export const BreadcrumbLink: FC<BreadcrumbLinkProps> = ({
  className,
  ref,
  asChild = false,
  children,
  ...props
}) => {
  const { render, children: content } = prepareAsChildProps(asChild, children);

  return useRender({
    defaultTagName: 'a',
    render,
    ref,
    props: {
      'data-slot': 'breadcrumb-link',
      className: cn(styles.link, className),
      ...props,
      children: content,
    },
  });
};

export const BreadcrumbPage: FC<HTMLAttributes<HTMLSpanElement>> = ({ className, ...props }) => (
  <span
    data-slot="breadcrumb-page"
    role="link"
    aria-disabled="true"
    aria-current="page"
    className={cn(styles.page, className)}
    {...props}
  />
);

export const BreadcrumbSeparator: FC<HTMLAttributes<HTMLSpanElement>> = ({
  className,
  children,
  ...props
}) => (
  <span
    data-slot="breadcrumb-separator"
    role="presentation"
    aria-hidden
    className={cn(styles.separator, className)}
    {...props}
  >
    {children ?? <ChevronRight size={ICON_SIZE} aria-hidden />}
  </span>
);

interface BreadcrumbEllipsisProps extends HTMLAttributes<HTMLSpanElement> {
  label?: string;
}

export const BreadcrumbEllipsis: FC<BreadcrumbEllipsisProps> = ({
  className,
  label = 'More',
  ...props
}) => (
  <span data-slot="breadcrumb-ellipsis" className={cn(styles.ellipsis, className)} {...props}>
    <MoreHorizontal size={ICON_SIZE} aria-hidden />
    <span className={styles.ellipsisLabel}>{label}</span>
  </span>
);
