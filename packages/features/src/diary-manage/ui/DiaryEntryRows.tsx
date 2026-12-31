'use client';

import type { FC } from 'react';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DiaryEntryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { DeleteEntryAction } from '../api/create-delete-entry-action';
import type { UpdateEntryAction } from '../api/create-update-entry-action';
import type { ShownDay } from '../model/shown-day';

import { DeleteEntryButton } from './diary-entry-rows/DeleteEntryButton';
import { EditEntryDialog } from './diary-entry-rows/EditEntryDialog';
import { useEditDialog } from './diary-entry-rows/use-edit-dialog';
import styles from './DiaryEntryRows.module.scss';

const ICON_SIZE = 16;

interface Props {
  entryList: DiaryEntryResponseDto[];
  shownDay: ShownDay;
  updateAction: UpdateEntryAction;
  deleteAction: DeleteEntryAction;
}

export const DiaryEntryRows: FC<Props> = ({ entryList, shownDay, updateAction, deleteAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const { entry: editedEntry, isOpen, openDialog, closeDialog } = useEditDialog();

  return (
    <>
      <ul className={styles.list}>
        {entryList.map((entry) => {
          const name = entry.name ?? translate('unnamed');

          return (
            <li key={entry.id} className={styles.row}>
              <div className={styles.content}>
                <Typography variant="body-m" fontWeight="semibold" className={styles.name}>
                  {name}
                </Typography>
                <Typography variant="body-s" className={styles.details}>
                  {entry.measure !== null &&
                    entry.quantity !== null &&
                    `${translate(`quantity.${entry.measure}`, { quantity: entry.quantity })}, `}
                  {translate('calories', { calories: entry.calories })}
                </Typography>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={translate('actions.edit', { name })}
                onClick={() => {
                  openDialog(entry);
                }}
              >
                <Pencil size={ICON_SIZE} />
              </Button>
              <DeleteEntryButton
                id={entry.id}
                name={name}
                shownDay={shownDay}
                deleteAction={deleteAction}
              />
            </li>
          );
        })}
      </ul>
      {editedEntry !== null && (
        <EditEntryDialog
          key={editedEntry.id}
          entry={editedEntry}
          isOpen={isOpen}
          shownDay={shownDay}
          updateAction={updateAction}
          onClose={closeDialog}
        />
      )}
    </>
  );
};
