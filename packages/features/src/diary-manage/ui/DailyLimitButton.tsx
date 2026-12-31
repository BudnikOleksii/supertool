'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Dialog } from '@supertool/ui/src/dialog/Dialog';

import type { SetDailyLimitAction } from '../api/create-set-daily-limit-action';
import type { DailyLimitFormValues } from '../model/daily-limit-form-schema';

import { useDiaryChange } from './change-error/use-diary-change';
import { DailyLimitForm } from './daily-limit-button/DailyLimitForm';

interface Props {
  dailyLimit: number | null;
  date: string;
  setLimitAction: SetDailyLimitAction;
}

export const DailyLimitButton: FC<Props> = ({ dailyLimit, date, setLimitAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.diaryManage);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { errorCode, isPending, clearError, requestChange } = useDiaryChange();
  const title = translate(dailyLimit === null ? 'limit.set' : 'limit.change');

  const handleClose = (): void => {
    if (!isPending) {
      clearError();
      setIsOpen(false);
    }
  };

  const handleSave = (values: DailyLimitFormValues): void => {
    requestChange({
      request: async () => setLimitAction({ values, shownDate: date }),
      onChanged: (isDayOver) => {
        setIsOpen(false);

        if (isDayOver) {
          router.replace(ROUTES.diary, { scroll: false });
        }
      },
    });
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setIsOpen(true);
        }}
      >
        {title}
      </Button>
      <Dialog
        open={isOpen}
        onOpenChange={handleClose}
        initialFocusRef={inputRef}
        title={title}
        description={translate('limit.description')}
        closeLabel={translate('form.close')}
      >
        <DailyLimitForm
          dailyLimit={dailyLimit}
          inputRef={inputRef}
          errorCode={errorCode}
          isPending={isPending}
          onSave={handleSave}
          onCancel={handleClose}
        />
      </Dialog>
    </>
  );
};
