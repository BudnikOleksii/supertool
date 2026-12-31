'use client';

import type { FC, Ref } from 'react';

import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import { useCallback, useMemo } from 'react';

import { getChoice } from '../lib/get-choice';
import { cn } from '../lib/utils';
import styles from './Combobox.module.scss';
import { FIRST_INDEX, useComboboxHighlight } from './use-combobox-highlight';
import { useComboboxIds } from './use-combobox-ids';
import { useComboboxKeyboard } from './use-combobox-keyboard';
import { useComboboxSearch } from './use-combobox-search';

const EMPTY_LIST_LENGTH = 0;
const SIDE_OFFSET = 4;
const COLLISION_PADDING = 0;

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
}

export interface ComboboxProps {
  optionList: ComboboxOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  unknownValueLabel?: string;
  emptyMessage?: string;
  searchLabel?: string;
  className?: string;
  error?: boolean;
  errorId?: string | undefined;
  fieldLabel?: string;
  ref?: Ref<HTMLButtonElement>;
  disabled?: boolean;
  container?: HTMLElement | null;
}

export const Combobox: FC<ComboboxProps> = ({
  optionList,
  value,
  onValueChange,
  placeholder = 'Search...',
  unknownValueLabel = 'Unknown value',
  emptyMessage = 'No results',
  searchLabel = 'Search options',
  className,
  error,
  errorId,
  fieldLabel,
  ref,
  disabled = false,
  container,
}) => {
  const { listboxId, getOptionId } = useComboboxIds();
  const highlight = useComboboxHighlight();
  const comboboxSearch = useComboboxSearch({
    onClose: highlight.resetHighlight,
    onSearchChange: highlight.resetHighlight,
  });

  const choice = useMemo(() => getChoice(optionList, value), [optionList, value]);
  const triggerLabelByStatus = { empty: placeholder, unknown: unknownValueLabel };
  const triggerLabel =
    choice.status === 'known' ? choice.label : triggerLabelByStatus[choice.status];

  const filteredOptionList = useMemo(() => {
    if (!comboboxSearch.search) {
      return optionList;
    }

    const lowerSearch = comboboxSearch.search.toLowerCase();

    return optionList.filter((option) => option.label.toLowerCase().includes(lowerSearch));
  }, [optionList, comboboxSearch.search]);

  const handleSelect = useCallback(
    (optionValue: string) => {
      onValueChange?.(optionValue === value ? '' : optionValue);
      comboboxSearch.changeOpen(false);
    },
    [onValueChange, value, comboboxSearch],
  );

  const { handleKeyDown, handleTriggerKeyDown } = useComboboxKeyboard({
    optionList,
    filteredOptionList,
    value,
    isDisabled: disabled,
    isOpen: comboboxSearch.isOpen,
    highlightedIndex: highlight.highlightedIndex,
    setHighlightedIndex: highlight.setHighlightedIndex,
    handleSelect,
    changeOpen: comboboxSearch.changeOpen,
  });

  return (
    <PopoverPrimitive.Root
      open={comboboxSearch.isOpen}
      onOpenChange={(open, eventDetails) => {
        comboboxSearch.changeOpen(open, eventDetails.reason);
      }}
    >
      <PopoverPrimitive.Trigger
        ref={ref}
        disabled={disabled}
        onKeyDown={handleTriggerKeyDown}
        render={(renderProps) => (
          <button
            {...renderProps}
            type="button"
            role="combobox"
            aria-expanded={comboboxSearch.isOpen}
            aria-controls={listboxId}
            aria-label={fieldLabel === undefined ? triggerLabel : `${fieldLabel}, ${triggerLabel}`}
            aria-invalid={errorId === undefined ? undefined : true}
            aria-describedby={errorId}
            data-unknown={choice.status === 'unknown' || undefined}
            data-slot="combobox-trigger"
            className={cn(styles.trigger, error && styles.error, className)}
            disabled={disabled}
          />
        )}
      >
        <span
          className={cn(
            styles.triggerText,
            choice.status === 'empty' && styles.placeholder,
            choice.status === 'unknown' && styles.unknown,
          )}
        >
          {triggerLabel}
        </span>
        <span className={styles.icon} aria-hidden>
          ▼
        </span>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal container={container ?? undefined}>
        <PopoverPrimitive.Positioner
          className={styles.positioner}
          sideOffset={SIDE_OFFSET}
          align="start"
          collisionPadding={COLLISION_PADDING}
        >
          <PopoverPrimitive.Popup
            data-slot="combobox-content"
            aria-label={searchLabel}
            className={styles.content}
            initialFocus={comboboxSearch.inputRef}
            finalFocus={comboboxSearch.checkShouldReturnFocus}
          >
            <div className={styles.searchWrapper}>
              <input
                ref={comboboxSearch.inputRef}
                data-slot="combobox-input"
                role="searchbox"
                aria-controls={listboxId}
                aria-activedescendant={
                  highlight.highlightedIndex >= FIRST_INDEX
                    ? getOptionId(highlight.highlightedIndex)
                    : undefined
                }
                aria-autocomplete="list"
                aria-label={searchLabel}
                className={styles.searchInput}
                placeholder={placeholder}
                value={comboboxSearch.search}
                onChange={(event) => {
                  comboboxSearch.setSearch(event.target.value);
                }}
                onKeyDown={handleKeyDown}
              />
            </div>
            <div
              ref={highlight.setListElement}
              id={listboxId}
              role="listbox"
              className={styles.list}
            >
              {filteredOptionList.length === EMPTY_LIST_LENGTH ? (
                <div className={styles.empty}>{emptyMessage}</div>
              ) : (
                filteredOptionList.map((option, index) => (
                  <div
                    key={option.value}
                    id={getOptionId(index)}
                    role="option"
                    aria-selected={option.value === value}
                    data-slot="combobox-item"
                    className={cn(
                      styles.item,
                      option.value === value && styles.selected,
                      index === highlight.highlightedIndex && styles.highlighted,
                    )}
                    onClick={() => {
                      handleSelect(option.value);
                    }}
                  >
                    <span className={styles.itemText}>
                      <span>{option.label}</span>
                      {option.description !== undefined && (
                        <>
                          {' '}
                          <span className={styles.itemDescription}>{option.description}</span>
                        </>
                      )}
                    </span>
                    {option.value === value && (
                      <svg
                        width="10"
                        height="8"
                        viewBox="0 0 10 8"
                        fill="none"
                        className={styles.checkIcon}
                        aria-hidden
                      >
                        <path
                          d="M1 4l3 3 5-6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </div>
                ))
              )}
            </div>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
};
