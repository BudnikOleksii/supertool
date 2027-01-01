import type { FC } from 'react';

import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Button } from '@supertool/ui/src/button/Button';

import type { ItemListKey } from './item-list-key';

import styles from './ItemButtons.module.scss';

const ICON_SIZE = 16;
const ONE_PLACE = 1;
const FIRST_INDEX = 0;

interface Props {
  listKey: ItemListKey;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}

export const ItemButtons: FC<Props> = ({ listKey, index, count, onMove, onRemove }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.${listKey}`);
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);
  const focusOrderRef = useRef<(HTMLButtonElement | null)[]>([]);
  const previousIndexRef = useRef(index);
  const number = index + ONE_PLACE;

  useEffect(() => {
    if (index !== previousIndexRef.current) {
      focusOrderRef.current.find((button) => button?.disabled === false)?.focus();
    }

    focusOrderRef.current = [];
    previousIndexRef.current = index;
  }, [index]);

  return (
    <div className={styles.container}>
      <Button
        ref={upRef}
        variant="ghost"
        size="icon"
        disabled={index === FIRST_INDEX}
        aria-label={translate('moveUp', { number })}
        onClick={() => {
          focusOrderRef.current = [upRef.current, downRef.current];
          onMove(index, index - ONE_PLACE);
        }}
      >
        <ArrowUp size={ICON_SIZE} />
      </Button>
      <Button
        ref={downRef}
        variant="ghost"
        size="icon"
        disabled={index === count - ONE_PLACE}
        aria-label={translate('moveDown', { number })}
        onClick={() => {
          focusOrderRef.current = [downRef.current, upRef.current];
          onMove(index, index + ONE_PLACE);
        }}
      >
        <ArrowDown size={ICON_SIZE} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={translate('remove', { number })}
        onClick={onRemove}
      >
        <Trash2 size={ICON_SIZE} />
      </Button>
    </div>
  );
};
