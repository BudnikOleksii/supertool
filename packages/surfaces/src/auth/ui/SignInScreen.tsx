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

import type { FetchLocaleAction } from './sign-in-screen/SignInFormSection';

import { SignInFormSection } from './sign-in-screen/SignInFormSection';
import styles from './SignInScreen.module.scss';

interface Props {
  fetchLocaleAction: FetchLocaleAction;
}

export const SignInScreen: FC<Props> = ({ fetchLocaleAction }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.authSurface}.signIn`);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
          <CardDescription>{translate('description')}</CardDescription>
        </CardHeader>
        <CardContent className={styles.content}>
          <SignInFormSection
            submitLabel={translate('submit')}
            fetchLocaleAction={fetchLocaleAction}
          />
          <Typography>
            {translate('noAccount')}{' '}
            <UnderlineLink component={NavigationLink} href={ROUTES.signUp}>
              {translate('signUpLink')}
            </UnderlineLink>
          </Typography>
        </CardContent>
      </Card>
    </div>
  );
};
