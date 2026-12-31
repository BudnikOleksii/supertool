'use client';

import type { FC } from 'react';

import { useLocale, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';

import type { ToolLink } from '../tool-link';

import styles from './ToolNav.module.scss';

export interface ToolNavProps {
  tools: ToolLink[];
}

// Without a prefix the other tool takes the language of the cookie, which another tab may have changed.
const getLocalizedToolUrl = (url: string, locale: string): string => `${url}/${locale}`;

export const ToolNav: FC<ToolNavProps> = ({ tools }) => {
  const translate = useTranslations();
  const locale = useLocale();

  return (
    <nav className={styles.nav} aria-label={translate(`${I18N_NAMESPACE.appFrame}.label`)}>
      <ul className={styles.list}>
        {tools.map(({ id, nameKey, url, isCurrent }) => (
          <li key={id}>
            {isCurrent ? (
              <Link href={ROUTES.home} className={styles.link} aria-current="true">
                {translate(nameKey)}
              </Link>
            ) : (
              <a href={getLocalizedToolUrl(url, locale)} className={styles.link}>
                {translate(nameKey)}
              </a>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
};
