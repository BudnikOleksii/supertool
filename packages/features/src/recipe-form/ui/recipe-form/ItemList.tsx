import type { FC, ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { ItemListKey } from './item-list-key';

import { ItemButtons } from './ItemButtons';
import styles from './ItemList.module.scss';

interface Props {
  listKey: ItemListKey;
  idList: string[];
  maxCount: number;
  renderFields: (index: number) => ReactNode;
  onAdd: () => void;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}

export const ItemList: FC<Props> = ({
  listKey,
  idList,
  maxCount,
  renderFields,
  onAdd,
  onMove,
  onRemove,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.${listKey}`);
  const titleId = useId();
  const limitId = useId();
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const count = idList.length;
  const previousCountRef = useRef(count);
  const isFull = count >= maxCount;

  useEffect(() => {
    if (count < previousCountRef.current) {
      addButtonRef.current?.focus();
    }

    previousCountRef.current = count;
  }, [count]);

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <Typography id={titleId} variant="title-s" tag="h2">
        {translate('title')}
      </Typography>
      <ol className={styles.list}>
        {idList.map((id, index) => (
          <li key={id} className={styles.item}>
            <div className={styles.fields}>{renderFields(index)}</div>
            <ItemButtons
              listKey={listKey}
              index={index}
              count={count}
              onMove={onMove}
              onRemove={() => {
                onRemove(index);
              }}
            />
          </li>
        ))}
      </ol>
      <div className={styles.footer}>
        <Button
          ref={addButtonRef}
          variant="outline"
          disabled={isFull}
          aria-describedby={isFull ? limitId : undefined}
          onClick={onAdd}
        >
          {translate('add')}
        </Button>
        {isFull && (
          <Typography id={limitId} variant="body-s" className={styles.limit}>
            {translate('limit', { max: maxCount })}
          </Typography>
        )}
      </div>
    </section>
  );
};
