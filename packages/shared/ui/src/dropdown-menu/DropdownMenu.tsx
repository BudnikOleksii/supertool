'use client';

import type { ComponentPropsWithoutRef, FC, PropsWithChildren, Ref, RefObject } from 'react';

import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { Check } from 'lucide-react';
import { useRef } from 'react';

import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

import { checkIsNativeButtonRender } from '../lib/check-is-native-button-render';
import { prepareAsChildProps } from '../lib/prepare-as-child-props';
import { cn } from '../lib/utils';
import styles from './DropdownMenu.module.scss';

const DEFAULT_SIDE_OFFSET = 4;
const DEFAULT_COLLISION_PADDING = 0;
const RADIO_INDICATOR_SIZE = 14;
const SELECT_EVENT_NAME = 'dropdown-menu.select';
const TAB_KEY = 'Tab';
const OUTSIDE_PRESS_REASON = 'outside-press';

const [ClosedByOutsidePressContext, useClosedByOutsidePressRef] = createStrictContext<
  RefObject<boolean>
>('DropdownMenuClosedByOutsidePressContext');

type PositionerProps = MenuPrimitive.Positioner.Props;

export interface DropdownMenuProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  modal?: boolean;
}

export const DropdownMenu: FC<PropsWithChildren<DropdownMenuProps>> = ({
  open,
  defaultOpen,
  onOpenChange,
  modal = true,
  children,
}) => {
  const isClosedByOutsidePressRef = useRef(false);

  return (
    <MenuPrimitive.Root
      open={open}
      defaultOpen={defaultOpen}
      modal={modal}
      loopFocus={false}
      onOpenChange={(nextOpen, eventDetails) => {
        isClosedByOutsidePressRef.current =
          !nextOpen && eventDetails.reason === OUTSIDE_PRESS_REASON;
        onOpenChange?.(nextOpen);
      }}
    >
      <ClosedByOutsidePressContext value={isClosedByOutsidePressRef}>
        {children}
      </ClosedByOutsidePressContext>
    </MenuPrimitive.Root>
  );
};

export interface DropdownMenuTriggerProps extends ComponentPropsWithoutRef<'button'> {
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export const DropdownMenuTrigger: FC<DropdownMenuTriggerProps> = ({
  asChild = false,
  children,
  ...props
}) => {
  const asChildProps = prepareAsChildProps(asChild, children);

  return (
    <MenuPrimitive.Trigger
      {...props}
      {...asChildProps}
      nativeButton={checkIsNativeButtonRender(asChildProps.render)}
    />
  );
};

export interface DropdownMenuContentProps extends ComponentPropsWithoutRef<'div'> {
  side?: PositionerProps['side'];
  sideOffset?: number;
  align?: PositionerProps['align'];
  alignOffset?: number;
  collisionPadding?: PositionerProps['collisionPadding'];
  sticky?: boolean;
  arrowPadding?: number;
  ref?: Ref<HTMLDivElement>;
}

export const DropdownMenuContent: FC<DropdownMenuContentProps> = ({
  className,
  side,
  sideOffset = DEFAULT_SIDE_OFFSET,
  align,
  alignOffset,
  collisionPadding = DEFAULT_COLLISION_PADDING,
  sticky,
  arrowPadding,
  onKeyDown,
  ref,
  ...props
}) => {
  const isClosedByOutsidePressRef = useClosedByOutsidePressRef();

  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner
        className={styles.positioner}
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        sticky={sticky}
        arrowPadding={arrowPadding}
      >
        <MenuPrimitive.Popup
          ref={ref}
          data-slot="dropdown-menu-content"
          className={cn(styles.content, className)}
          finalFocus={() => !isClosedByOutsidePressRef.current}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.key === TAB_KEY) {
              event.preventDefault();
              event.preventBaseUIHandler();
            }
          }}
          {...props}
        />
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
};

export interface DropdownMenuItemProps extends Omit<ComponentPropsWithoutRef<'div'>, 'onSelect'> {
  disabled?: boolean;
  textValue?: string;
  onSelect?: (event: Event) => void;
  asChild?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export const DropdownMenuItem: FC<DropdownMenuItemProps> = ({
  className,
  textValue,
  onSelect,
  onClick,
  asChild = false,
  children,
  ...props
}) => (
  <MenuPrimitive.Item
    data-slot="dropdown-menu-item"
    className={cn(styles.item, className)}
    label={textValue}
    onClick={(event) => {
      onClick?.(event);
      const selectEvent = new Event(SELECT_EVENT_NAME, { cancelable: true });
      onSelect?.(selectEvent);
      if (selectEvent.defaultPrevented) {
        event.preventBaseUIHandler();
      }
    }}
    {...props}
    {...prepareAsChildProps(asChild, children)}
  />
);

export interface DropdownMenuLabelProps extends ComponentPropsWithoutRef<'div'> {
  ref?: Ref<HTMLDivElement>;
}

export const DropdownMenuLabel: FC<DropdownMenuLabelProps> = ({ className, ...props }) => (
  <div data-slot="dropdown-menu-label" className={cn(styles.label, className)} {...props} />
);

export interface DropdownMenuSeparatorProps extends ComponentPropsWithoutRef<'div'> {
  ref?: Ref<HTMLDivElement>;
}

export const DropdownMenuSeparator: FC<DropdownMenuSeparatorProps> = ({ className, ...props }) => (
  <MenuPrimitive.Separator
    data-slot="dropdown-menu-separator"
    className={cn(styles.separator, className)}
    {...props}
  />
);

export interface DropdownMenuRadioGroupProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'defaultValue'
> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  ref?: Ref<HTMLDivElement>;
}

export const DropdownMenuRadioGroup: FC<DropdownMenuRadioGroupProps> = ({
  onValueChange,
  ...props
}) => (
  <MenuPrimitive.RadioGroup
    {...props}
    onValueChange={(value: string) => {
      onValueChange?.(value);
    }}
  />
);

export interface DropdownMenuRadioItemProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'onSelect'
> {
  value: string;
  disabled?: boolean;
  textValue?: string;
  onSelect?: (event: Event) => void;
  ref?: Ref<HTMLDivElement>;
}

export const DropdownMenuRadioItem: FC<DropdownMenuRadioItemProps> = ({
  className,
  textValue,
  onSelect,
  onClick,
  children,
  ...props
}) => (
  <MenuPrimitive.RadioItem
    data-slot="dropdown-menu-radio-item"
    className={cn(styles.item, styles.radioItem, className)}
    label={textValue}
    closeOnClick
    onClick={(event) => {
      onClick?.(event);
      onSelect?.(new Event(SELECT_EVENT_NAME, { cancelable: true }));
    }}
    {...props}
  >
    <span className={styles.radioIndicator}>
      <MenuPrimitive.RadioItemIndicator>
        <Check size={RADIO_INDICATOR_SIZE} aria-hidden="true" />
      </MenuPrimitive.RadioItemIndicator>
    </span>
    {children}
  </MenuPrimitive.RadioItem>
);
