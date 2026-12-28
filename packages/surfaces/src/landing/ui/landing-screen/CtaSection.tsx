import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CtaSection.module.scss';

const CTA_TITLE_ID = 'cta-title';

export const CtaSection: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.landingSurface}.content.cta`);

  return (
    <section className={styles.cta} aria-labelledby={CTA_TITLE_ID}>
      <div className={styles.ctaContainer}>
        <Typography
          id={CTA_TITLE_ID}
          className={styles.ctaTitle}
          variant="title-l"
          tag="h2"
          fontWeight="bold"
        >
          {translate('title')}
        </Typography>
        <Typography className={styles.ctaSubtitle} variant="body-l" tag="p">
          {translate('subtitle')}
        </Typography>
        <div className={styles.ctaActions}>
          <Button component={Link} href={ROUTES.signUp} size="lg">
            {translate('getStarted')}
          </Button>
          <Button component={Link} href={ROUTES.signIn} variant="outline" size="lg">
            {translate('signIn')}
          </Button>
        </div>
      </div>
    </section>
  );
};
