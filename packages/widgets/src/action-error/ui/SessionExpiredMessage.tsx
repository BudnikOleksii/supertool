'use client';

import type { FC, ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { UnderlineLink } from '@supertool/ui/src/underline-link/UnderlineLink';

import styles from './SessionExpiredMessage.module.scss';

const renderSignInLink = (label: ReactNode): ReactNode => (
  <UnderlineLink component={Link} href={ROUTES.signIn} className={styles.link}>
    {label}
  </UnderlineLink>
);

export const SessionExpiredMessage: FC = () => {
  const translateError = useTranslations(`${I18N_NAMESPACE.authShared}.errors`);

  return translateError.rich('sessionExpired', { link: renderSignInLink });
};
