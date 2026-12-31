import type { FC } from 'react';

import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { buildDayHref } from '@supertool/entities/src/diary-day/model/build-day-href';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@supertool/ui/src/alert-dialog/AlertDialog';
import { Button } from '@supertool/ui/src/button/Button';

import type { DeleteEntryAction, DeleteEntryInput } from '../../api/create-delete-entry-action';

import { ChangeError } from '../change-error/ChangeError';
import { useDiaryChange } from '../change-error/use-diary-change';
import styles from './DeleteEntryButton.module.scss';

const ICON_SIZE = 16;

interface Props extends DeleteEntryInput {
  name: string;
  deleteAction: DeleteEntryAction;
}

export const DeleteEntryButton: FC<Props> = ({ id, name, shownDay, deleteAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { errorCode, isPending, clearError, requestChange } = useDiaryChange();
  const confirmRef = useFocusAfterPending(isPending);

  const handleOpenChange = (isNextOpen: boolean): void => {
    if (!isPending) {
      clearError();
      setIsOpen(isNextOpen);
    }
  };

  const handleDelete = (): void => {
    requestChange({
      request: async () => deleteAction({ id, shownDay }),
      onChanged: (isDayOver) => {
        setIsOpen(false);

        if (isDayOver) {
          router.replace(buildDayHref(shownDay.date), { scroll: false });
        }
      },
    });
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={translate('actions.delete', { name })}>
          <Trash2 size={ICON_SIZE} />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{translate('delete.title')}</AlertDialogTitle>
          <AlertDialogDescription className={styles.description}>
            {translate('delete.description', { name })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ChangeError code={errorCode} />
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="outline" disabled={isPending}>
              {translate('delete.cancel')}
            </Button>
          </AlertDialogCancel>
          <AlertDialogAction
            ref={confirmRef}
            onClick={(event) => {
              event.preventDefault();
              handleDelete();
            }}
          >
            <Button variant="destructive" disabled={isPending}>
              {translate('delete.confirm')}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
