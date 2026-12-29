'use client';

import type { ComponentPropsWithoutRef, FC, Ref } from 'react';

import { Accordion as AccordionPrimitive } from '@base-ui/react/accordion';
import { ChevronDown } from 'lucide-react';

import { prepareAsChildProps } from '../lib/prepare-as-child-props';
import { cn } from '../lib/utils';
import styles from './Accordion.module.scss';
import { getAccordionNavigationTarget } from './get-accordion-navigation-target';

const CHEVRON_SIZE = 16;
const EMPTY_VALUE_LIST: string[] = [];

interface AccordionBaseProps extends Omit<ComponentPropsWithoutRef<'div'>, 'defaultValue' | 'dir'> {
  disabled?: boolean;
  orientation?: 'horizontal' | 'vertical';
  dir?: 'ltr' | 'rtl';
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export interface AccordionSingleProps extends AccordionBaseProps {
  type: 'single';
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  collapsible?: boolean;
}

export interface AccordionMultipleProps extends AccordionBaseProps {
  type: 'multiple';
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
}

export type AccordionProps = AccordionSingleProps | AccordionMultipleProps;

const convertSingleValueToList = (value: string | undefined): string[] | undefined => {
  if (value === undefined) {
    return undefined;
  }

  return value === '' ? EMPTY_VALUE_LIST : [value];
};

type AccordionRootProps = AccordionPrimitive.Root.Props<string> & {
  asChild?: boolean;
  dir?: 'ltr' | 'rtl';
};

const prepareRootProps = (props: AccordionProps): AccordionRootProps => {
  if (props.type === 'multiple') {
    const { type: _type, value, defaultValue, onValueChange, ...elementProps } = props;

    return {
      ...elementProps,
      multiple: true,
      value,
      defaultValue,
      onValueChange: (valueList) => {
        onValueChange?.(valueList);
      },
    };
  }

  const {
    type: _type,
    value,
    defaultValue,
    onValueChange,
    collapsible = false,
    ...elementProps
  } = props;

  return {
    ...elementProps,
    multiple: false,
    value: convertSingleValueToList(value),
    defaultValue: convertSingleValueToList(defaultValue),
    onValueChange: (valueList, eventDetails) => {
      const [nextValue = ''] = valueList;
      if (nextValue === '' && !collapsible) {
        eventDetails.cancel();

        return;
      }
      onValueChange?.(nextValue);
    },
  };
};

export const Accordion: FC<AccordionProps> = (props) => {
  const {
    asChild = false,
    children,
    onKeyDown,
    orientation = 'vertical',
    dir = 'ltr',
    ...rootProps
  } = prepareRootProps(props);

  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      orientation={orientation}
      dir={dir}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        const target = getAccordionNavigationTarget({
          root: event.currentTarget,
          current: event.target,
          key: event.key,
          orientation,
          dir,
        });
        if (target) {
          event.preventDefault();
          target.focus();
        }
      }}
      {...rootProps}
      {...prepareAsChildProps(asChild, children)}
    />
  );
};

export interface AccordionItemProps extends ComponentPropsWithoutRef<'div'> {
  value: string;
  disabled?: boolean;
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export const AccordionItem: FC<AccordionItemProps> = ({
  className,
  asChild = false,
  children,
  ...props
}) => (
  <AccordionPrimitive.Item
    data-slot="accordion-item"
    className={cn(styles.item, className)}
    {...props}
    {...prepareAsChildProps(asChild, children)}
  />
);

const HEADER_ELEMENT_MAP = {
  h2: <h2 />,
  h3: <h3 />,
  div: <div />,
};

export interface AccordionTriggerProps extends ComponentPropsWithoutRef<'button'> {
  headerTag?: keyof typeof HEADER_ELEMENT_MAP;
  ref?: Ref<HTMLButtonElement>;
}

export const AccordionTrigger: FC<AccordionTriggerProps> = ({
  headerTag = 'h3',
  className,
  children,
  ...props
}) => (
  <AccordionPrimitive.Header className={styles.header} render={HEADER_ELEMENT_MAP[headerTag]}>
    <AccordionPrimitive.Trigger
      data-slot="accordion-trigger"
      className={cn(styles.trigger, className)}
      {...props}
    >
      {children}
      <ChevronDown className={styles.chevron} size={CHEVRON_SIZE} aria-hidden />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
);

export interface AccordionContentProps extends ComponentPropsWithoutRef<'div'> {
  forceMount?: true;
  ref?: Ref<HTMLDivElement>;
}

export const AccordionContent: FC<AccordionContentProps> = ({
  className,
  children,
  forceMount,
  ...props
}) => (
  <AccordionPrimitive.Panel
    data-slot="accordion-content"
    className={cn(styles.content, className)}
    keepMounted={forceMount}
    {...props}
  >
    <div className={styles.contentInner}>{children}</div>
  </AccordionPrimitive.Panel>
);
