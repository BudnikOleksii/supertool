import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DiaryEntryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { buildDayHref } from '@supertool/entities/src/diary-day/model/build-day-href';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Dialog } from '@supertool/ui/src/dialog/Dialog';

import type { UpdateEntryAction } from '../../api/create-update-entry-action';
import type { EntryChange } from '../../model/build-entry-body';
import type { ShownDay } from '../../model/shown-day';

import { useDiaryChange } from '../change-error/use-diary-change';
import { FoodEntryForm } from './FoodEntryForm';
import { QuantityEntryForm } from './QuantityEntryForm';

interface Props {
  entry: DiaryEntryResponseDto;
  isOpen: boolean;
  shownDay: ShownDay;
  updateAction: UpdateEntryAction;
  onClose: () => void;
}

export const EditEntryDialog: FC<Props> = ({ entry, isOpen, shownDay, updateAction, onClose }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { errorCode, isPending, clearError, requestChange } = useDiaryChange();

  const handleClose = (): void => {
    if (!isPending) {
      clearError();
      onClose();
    }
  };

  const handleSave = (change: EntryChange): void => {
    requestChange({
      request: async () => updateAction({ id: entry.id, change, shownDay }),
      onChanged: (isDayOver) => {
        onClose();

        if (isDayOver) {
          router.replace(buildDayHref(shownDay.date), { scroll: false });
        }
      },
    });
  };

  const formProps = {
    inputRef,
    errorCode,
    isPending,
    onSave: handleSave,
    onCancel: handleClose,
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleClose}
      initialFocusRef={inputRef}
      title={translate('form.editTitle')}
      description={entry.name ?? translate('unnamed')}
      closeLabel={translate('form.close')}
    >
      {entry.measure === null ? (
        <FoodEntryForm entry={entry} {...formProps} />
      ) : (
        <QuantityEntryForm quantity={entry.quantity} measure={entry.measure} {...formProps} />
      )}
    </Dialog>
  );
};
