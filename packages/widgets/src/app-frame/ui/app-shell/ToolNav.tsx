import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { ToolRegistryEntry } from '@supertool/config/src/tools-registry/tools';
import { NavigationLink } from '@supertool/lib/src/i18n-navigation/NavigationLink';

import styles from './ToolNav.module.scss';

export interface ToolNavProps {
  tools: ToolRegistryEntry[];
}

export const ToolNav: FC<ToolNavProps> = ({ tools }) => {
  const translate = useTranslations();

  return (
    <nav className={styles.nav} aria-label={translate(`${I18N_NAMESPACE.appFrame}.label`)}>
      <ul className={styles.list}>
        {tools.map((tool) => (
          <li key={tool.id}>
            <NavigationLink href={tool.path} className={styles.link}>
              {translate(tool.nameKey)}
            </NavigationLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};
