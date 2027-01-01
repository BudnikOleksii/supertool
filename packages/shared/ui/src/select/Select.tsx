'use client';

import type { FC } from 'react';

import { Select as SelectPrimitive } from '@base-ui/react/select';
import { useId } from 'react';

import { getChoice } from '../lib/get-choice';
import { cn } from '../lib/utils';
import styles from './Select.module.scss';

const EMPTY_LIST_LENGTH = 0;

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  optionList: SelectOption[];
  ariaLabel?: string;
  placeholder?: string;
  unknownValueLabel?: string;
  emptyMessage?: string;
  className?: string;
  disabled?: boolean;
  error?: boolean;
}

export const Select: FC<SelectProps> = ({
  id,
  value,
  onValueChange,
  optionList,
  ariaLabel,
  placeholder,
  unknownValueLabel = 'Unknown value',
  emptyMessage = 'No options',
  className,
  disabled = false,
  error = false,
}) => {
  const emptyMessageId = useId();
  const choice = getChoice(optionList, value);
  const isKnown = choice.status === 'known';
  const isUnknown = choice.status === 'unknown';
  const unknownText = isUnknown ? unknownValueLabel : undefined;
  const isListEmpty = optionList.length === EMPTY_LIST_LENGTH;

  const handleValueChange = (nextValue: string | null): void => {
    if (nextValue !== null) {
      onValueChange(nextValue);
    }
  };

  return (
    <SelectPrimitive.Root<string>
      items={optionList}
      value={isKnown ? value : null}
      onValueChange={handleValueChange}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        data-slot="select-trigger"
        data-unknown={isUnknown || undefined}
        aria-invalid={error || undefined}
        className={cn(styles.trigger, error && styles.error, className)}
        aria-label={ariaLabel}
      >
        <SelectPrimitive.Value
          className={cn(styles.value, isUnknown && styles.unknown)}
          placeholder={placeholder}
        >
          {isKnown ? choice.label : unknownText}
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon className={styles.icon}>▼</SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          className={styles.positioner}
          side="bottom"
          align="start"
          sideOffset={4}
          alignItemWithTrigger={false}
        >
          <SelectPrimitive.Popup data-slot="select-content" className={styles.content}>
            <SelectPrimitive.ScrollUpArrow className={styles.scrollButton}>
              <span aria-hidden>▲</span>
            </SelectPrimitive.ScrollUpArrow>
            <SelectPrimitive.List
              className={styles.viewport}
              aria-describedby={isListEmpty ? emptyMessageId : undefined}
            >
              {optionList.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  data-slot="select-item"
                  className={styles.item}
                >
                  <SelectPrimitive.ItemText className={styles.itemText}>
                    {option.label}
                  </SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator className={styles.itemIndicator}>
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none" aria-hidden>
                      <path
                        d="M1 4l3 3 5-6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
            {isListEmpty && (
              <div id={emptyMessageId} className={styles.empty}>
                {emptyMessage}
              </div>
            )}
            <SelectPrimitive.ScrollDownArrow className={styles.scrollButton}>
              <span aria-hidden>▼</span>
            </SelectPrimitive.ScrollDownArrow>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
};
