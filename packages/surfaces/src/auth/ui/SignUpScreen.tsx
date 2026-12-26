import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { NavigationLink } from '@supertool/lib/src/i18n-navigation/NavigationLink';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';
import { Typography } from '@supertool/ui/src/typography/Typography';
import { UnderlineLink } from '@supertool/ui/src/underline-link/UnderlineLink';

import { SignUpFormSection } from './sign-up-screen/SignUpFormSection';
import styles from './SignUpScreen.module.scss';

export const SignUpScreen: FC = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.authSurface}.signUp`);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
          <CardDescription>{translate('description')}</CardDescription>
        </CardHeader>
        <CardContent className={styles.content}>
          <SignUpFormSection submitLabel={translate('submit')} />
          <Typography>
            {translate('haveAccount')}{' '}
            <UnderlineLink component={NavigationLink} href={ROUTES.signIn}>
              {translate('signInLink')}
            </UnderlineLink>
          </Typography>
        </CardContent>
      </Card>
    </div>
  );
};
