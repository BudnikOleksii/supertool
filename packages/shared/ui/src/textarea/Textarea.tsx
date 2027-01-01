import type { FC, Ref, TextareaHTMLAttributes } from 'react';

import { cn } from '../lib/utils';
import styles from './Textarea.module.scss';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export const Textarea: FC<TextareaProps> = ({ className, error, ...props }) => (
  <textarea
    data-slot="textarea"
    aria-invalid={error || undefined}
    className={cn(styles.textarea, error && styles.error, className)}
    {...props}
  />
);
