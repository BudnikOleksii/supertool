import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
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

interface Props {
  successPath: string;
}

export const SignUpScreen: FC<Props> = ({ successPath }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.authSurface}.signUp`);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle tag="h1">{translate('title')}</CardTitle>
          <CardDescription>{translate('description')}</CardDescription>
        </CardHeader>
        <CardContent className={styles.content}>
          <SignUpFormSection submitLabel={translate('submit')} successPath={successPath} />
          <Typography>
            {translate('haveAccount')}{' '}
            <UnderlineLink component={Link} href={ROUTES.signIn}>
              {translate('signInLink')}
            </UnderlineLink>
          </Typography>
        </CardContent>
      </Card>
    </div>
  );
};
