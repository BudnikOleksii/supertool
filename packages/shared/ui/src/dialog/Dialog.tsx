'use client';

import type { FC, ReactNode, RefObject } from 'react';

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { isValidElement } from 'react';

import { checkIsNativeButtonRender } from '../lib/check-is-native-button-render';
import { cn } from '../lib/utils';
import { Typography } from '../typography/Typography';
import styles from './Dialog.module.scss';

export interface DialogProps {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialFocusRef?: RefObject<HTMLElement | null>;
  getFinalFocus?: () => HTMLElement | null;
  title: string;
  description: string;
  closeLabel: string;
  children: ReactNode;
  className?: string;
}

export const Dialog: FC<DialogProps> = ({
  trigger,
  open,
  onOpenChange,
  initialFocusRef,
  getFinalFocus,
  title,
  description,
  closeLabel,
  children,
  className,
}) => {
  const triggerRender = isValidElement(trigger) ? trigger : undefined;

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(isNextOpen) => {
        onOpenChange?.(isNextOpen);
      }}
    >
      {trigger !== undefined && (
        <DialogPrimitive.Trigger
          render={triggerRender}
          nativeButton={checkIsNativeButtonRender(triggerRender)}
        >
          {triggerRender ? undefined : trigger}
        </DialogPrimitive.Trigger>
      )}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className={styles.overlay} />
        <DialogPrimitive.Popup
          data-slot="dialog-content"
          className={cn(styles.content, className)}
          initialFocus={initialFocusRef}
          finalFocus={getFinalFocus}
        >
          <header className={styles.header}>
            <DialogPrimitive.Title
              data-slot="dialog-title"
              className={styles.title}
              render={(renderProps) => (
                <Typography tag="h2" variant="title-m" fontWeight="semibold" {...renderProps} />
              )}
            >
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close className={styles.close} aria-label={closeLabel}>
              ✕
            </DialogPrimitive.Close>
          </header>
          <DialogPrimitive.Description
            data-slot="dialog-description"
            className={styles.description}
            render={(renderProps) => <Typography variant="body-m" {...renderProps} />}
          >
            {description}
          </DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
