'use client';

import type {
  ComponentPropsWithoutRef,
  FC,
  HTMLAttributes,
  PropsWithChildren,
  Ref,
  RefObject,
} from 'react';

import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';
import { useRef } from 'react';

import { createStrictContext } from '@supertool/lib/src/strict-context/create-strict-context';

import { checkIsNativeButtonRender } from '../lib/check-is-native-button-render';
import { prepareAsChildProps } from '../lib/prepare-as-child-props';
import { cn } from '../lib/utils';
import { Typography } from '../typography/Typography';
import styles from './AlertDialog.module.scss';

const [CancelRefContext, useCancelRef] = createStrictContext<RefObject<HTMLButtonElement | null>>(
  'AlertDialogCancelRefContext',
);

export interface AlertDialogProps {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
}

export const AlertDialog: FC<PropsWithChildren<AlertDialogProps>> = ({
  open,
  defaultOpen,
  onOpenChange,
  children,
}) => (
  <AlertDialogPrimitive.Root
    open={open}
    defaultOpen={defaultOpen}
    onOpenChange={(nextOpen) => {
      onOpenChange?.(nextOpen);
    }}
  >
    {children}
  </AlertDialogPrimitive.Root>
);

interface AlertDialogButtonProps extends ComponentPropsWithoutRef<'button'> {
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export const AlertDialogTrigger: FC<AlertDialogButtonProps> = ({
  asChild = false,
  children,
  ...props
}) => {
  const asChildProps = prepareAsChildProps(asChild, children);

  return (
    <AlertDialogPrimitive.Trigger
      {...props}
      {...asChildProps}
      nativeButton={checkIsNativeButtonRender(asChildProps.render)}
    />
  );
};

interface AlertDialogContentProps extends ComponentPropsWithoutRef<'div'> {
  size?: 'default' | 'sm';
  ref?: Ref<HTMLDivElement>;
}

export const AlertDialogContent: FC<AlertDialogContentProps> = ({
  className,
  size = 'default',
  children,
  ref,
  ...props
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Backdrop className={styles.overlay} />
      <AlertDialogPrimitive.Popup
        ref={ref}
        data-slot="alert-dialog-content"
        className={cn(styles.content, size === 'sm' && styles.contentSm, className)}
        initialFocus={() => cancelRef.current ?? true}
        {...props}
      >
        <CancelRefContext value={cancelRef}>{children}</CancelRefContext>
      </AlertDialogPrimitive.Popup>
    </AlertDialogPrimitive.Portal>
  );
};

export const AlertDialogHeader: FC<HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div data-slot="alert-dialog-header" className={cn(styles.header, className)} {...props} />
);

export const AlertDialogFooter: FC<HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div data-slot="alert-dialog-footer" className={cn(styles.footer, className)} {...props} />
);

export const AlertDialogTitle: FC<ComponentPropsWithoutRef<'h2'>> = ({ className, ...props }) => (
  <AlertDialogPrimitive.Title
    data-slot="alert-dialog-title"
    className={cn(styles.title, className)}
    {...props}
    render={(renderProps) => (
      <Typography tag="h2" variant="title-m" fontWeight="semibold" {...renderProps} />
    )}
  />
);

export const AlertDialogDescription: FC<ComponentPropsWithoutRef<'p'>> = ({
  className,
  ...props
}) => (
  <AlertDialogPrimitive.Description
    data-slot="alert-dialog-description"
    className={cn(styles.description, className)}
    {...props}
    render={(renderProps) => <Typography variant="body-m" {...renderProps} />}
  />
);

const assignRef = <T,>(ref: Ref<T> | undefined, node: T | null) => {
  if (typeof ref === 'function') {
    ref(node);
  } else if (ref) {
    ref.current = node;
  }
};

const AlertDialogClose: FC<
  AlertDialogButtonProps & { cancelRef?: RefObject<HTMLButtonElement | null> | null }
> = ({ asChild = true, children, onClick, ref, cancelRef, ...props }) => {
  const asChildProps = prepareAsChildProps(asChild, children);

  return (
    <AlertDialogPrimitive.Close
      {...props}
      ref={(node: HTMLButtonElement | null) => {
        assignRef(ref, node);
        if (cancelRef) {
          cancelRef.current = node;
        }
      }}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) {
          event.preventBaseUIHandler();
        }
      }}
      {...asChildProps}
      nativeButton={checkIsNativeButtonRender(asChildProps.render)}
    />
  );
};

export const AlertDialogAction: FC<AlertDialogButtonProps> = (props) => (
  <AlertDialogClose {...props} />
);

export const AlertDialogCancel: FC<AlertDialogButtonProps> = (props) => {
  const cancelRef = useCancelRef();

  return <AlertDialogClose {...props} cancelRef={cancelRef} />;
};
