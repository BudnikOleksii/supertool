import type { FC, PropsWithChildren, SubmitEventHandler } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { Button } from '@supertool/ui/src/button/Button';
import { FieldGroup } from '@supertool/ui/src/field/Field';

import { ChangeError } from '../change-error/ChangeError';
import styles from './EntryFormFrame.module.scss';

interface Props {
  errorCode: string | null;
  isPending: boolean;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onCancel: () => void;
}

export const EntryFormFrame: FC<PropsWithChildren<Props>> = ({
  errorCode,
  isPending,
  onSubmit,
  onCancel,
  children,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const submitRef = useFocusAfterPending(isPending);

  return (
    <form onSubmit={onSubmit} className={styles.form} noValidate>
      <FieldGroup>{children}</FieldGroup>
      <ChangeError code={errorCode} />
      <div className={styles.actions}>
        <Button variant="outline" disabled={isPending} onClick={onCancel}>
          {translate('cancel')}
        </Button>
        <Button ref={submitRef} type="submit" disabled={isPending}>
          {translate('save')}
        </Button>
      </div>
    </form>
  );
};
