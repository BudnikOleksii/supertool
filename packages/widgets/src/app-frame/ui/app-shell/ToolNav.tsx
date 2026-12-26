'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { ToolRegistryEntry } from '@supertool/config/src/tools-registry/tools';
import { Link, usePathname } from '@supertool/lib/src/i18n-navigation/navigation';

import { getActiveHref } from '../../model/active-route';
import styles from './ToolNav.module.scss';

export interface ToolNavProps {
  tools: ToolRegistryEntry[];
}

export const ToolNav: FC<ToolNavProps> = ({ tools }) => {
  const translate = useTranslations();
  const pathname = usePathname();

  const activeHref = getActiveHref(
    pathname,
    tools.map(({ path }) => ({ href: path })),
  );

  return (
    <nav className={styles.nav} aria-label={translate(`${I18N_NAMESPACE.appFrame}.label`)}>
      <ul className={styles.list}>
        {tools.map((tool) => (
          <li key={tool.id}>
            <Link
              href={tool.path}
              className={styles.link}
              aria-current={tool.path === activeHref ? 'page' : undefined}
            >
              {translate(tool.nameKey)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
