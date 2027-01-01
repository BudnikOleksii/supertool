'use client';

import type { FC, ReactNode, Ref } from 'react';

import { Autocomplete as AutocompletePrimitive } from '@base-ui/react/autocomplete';
import { useState } from 'react';

import { Input } from '../input/Input';
import styles from './Autocomplete.module.scss';

const EMPTY_COUNT = 0;
const SIDE_OFFSET = 4;
const TYPED_REASON = 'input-change';

export interface AutocompleteOption {
  value: string;
  label: string;
  description?: ReactNode;
}

export interface AutocompleteProps {
  id?: string;
  value: string;
  optionList: AutocompleteOption[];
  listLabel: string;
  error?: boolean;
  'aria-describedby'?: string | undefined;
  ref?: Ref<HTMLInputElement>;
  onValueChange: (value: string) => void;
  onOptionSelect: (value: string) => void;
  onBlur?: () => void;
}

export const Autocomplete: FC<AutocompleteProps> = ({
  value,
  optionList,
  listLabel,
  error = false,
  onValueChange,
  onOptionSelect,
  ...inputProps
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { contains } = AutocompletePrimitive.useFilter();
  const matchingList = optionList.filter(({ label }) => contains(label, value.trim()));

  return (
    <AutocompletePrimitive.Root
      items={optionList}
      filteredItems={matchingList}
      open={isOpen && matchingList.length > EMPTY_COUNT}
      onOpenChange={setIsOpen}
      value={value}
      onValueChange={(nextValue, { reason }) => {
        if (reason === TYPED_REASON) {
          onValueChange(nextValue);
        }
      }}
    >
      <AutocompletePrimitive.Input
        {...inputProps}
        render={(renderProps) => <Input {...renderProps} error={error} />}
      />
      <AutocompletePrimitive.Portal>
        <AutocompletePrimitive.Positioner
          className={styles.positioner}
          sideOffset={SIDE_OFFSET}
          align="start"
        >
          <AutocompletePrimitive.Popup data-slot="autocomplete-content" className={styles.content}>
            <AutocompletePrimitive.List aria-label={listLabel} className={styles.list}>
              {({ value: optionValue, label, description }: AutocompleteOption) => (
                <AutocompletePrimitive.Item
                  key={optionValue}
                  value={{ value: optionValue, label }}
                  className={styles.item}
                  onClick={() => {
                    onOptionSelect(optionValue);
                  }}
                >
                  <span>{label}</span>
                  {description !== undefined && (
                    <>
                      {' '}
                      <span className={styles.description}>{description}</span>
                    </>
                  )}
                </AutocompletePrimitive.Item>
              )}
            </AutocompletePrimitive.List>
          </AutocompletePrimitive.Popup>
        </AutocompletePrimitive.Positioner>
      </AutocompletePrimitive.Portal>
    </AutocompletePrimitive.Root>
  );
};
