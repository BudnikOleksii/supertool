import type { FC } from 'react';

import { useNow, useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './LandingFooter.module.scss';

export const LandingFooter: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.landingSurface}.content.footer`);
  const currentYear = useNow().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.footerContainer}>
        <Typography className={styles.tagline} variant="body-m">
          {translate('tagline')}
        </Typography>
        <div className={styles.links}>
          <Link className={styles.link} href={ROUTES.signIn}>
            <Typography variant="body-s">{translate('signIn')}</Typography>
          </Link>
          <Link className={styles.link} href={ROUTES.signUp}>
            <Typography variant="body-s">{translate('signUp')}</Typography>
          </Link>
        </div>
        <Typography className={styles.copyright} variant="body-s">
          {translate('copyright', { year: currentYear })}
        </Typography>
      </div>
    </footer>
  );
};
