import type { FC, PropsWithChildren, SubmitEventHandler } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { Button } from '@supertool/ui/src/button/Button';

import { ChangeError } from '../change-error/ChangeError';
import styles from './RecordFormFrame.module.scss';

interface Props {
  isPending: boolean;
  errorKey: string | null;
  onSubmit: SubmitEventHandler<HTMLFormElement>;
}

export const RecordFormFrame: FC<PropsWithChildren<Props>> = ({
  isPending,
  errorKey,
  onSubmit,
  children,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.diaryManage}.form`);
  const submitRef = useFocusAfterPending(isPending);

  return (
    <form
      onSubmit={onSubmit}
      className={styles.form}
      aria-label={translate('recordTitle')}
      noValidate
    >
      {children}
      <ChangeError code={errorKey} />
      <Button ref={submitRef} type="submit" className={styles.submit} disabled={isPending}>
        {translate('record')}
      </Button>
    </form>
  );
};
