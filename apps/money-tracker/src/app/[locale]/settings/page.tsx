import type { FC } from 'react';

import { getTranslations, setRequestLocale } from 'next-intl/server';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@supertool/ui/src/card/Card';
import { cn } from '@supertool/ui/src/lib/utils';
import { ChangePasswordForm } from '@supertool/widgets/src/components/change-password-form/ChangePasswordForm';

import { SessionExpiredMessage } from '../../../components/action-error-message/SessionExpiredMessage';
import { resolveOnboardedProfile } from '../../../utils/resolve-onboarded-profile';
import { DeleteAccountSection } from './components/delete-account-section/DeleteAccountSection';
import { ProfileForm } from './components/profile-form/ProfileForm';
import styles from './page.module.scss';

interface Props {
  params: Promise<{ locale: string }>;
}

const sessionExpiredMessage = <SessionExpiredMessage />;

const SettingsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const profile = await resolveOnboardedProfile(locale);

  const translate = await getTranslations(I18N_NAMESPACE.settingsPage);

  return (
    <div className={styles.container}>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('title')}</CardTitle>
          <CardDescription>{translate('description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm profile={profile} />
        </CardContent>
      </Card>
      <Card className={styles.card}>
        <CardHeader>
          <CardTitle>{translate('changePasswordTitle')}</CardTitle>
          <CardDescription>{translate('changePasswordDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm sessionExpiredMessage={sessionExpiredMessage} />
        </CardContent>
      </Card>
      <Card className={cn(styles.card, styles.dangerCard)}>
        <CardHeader>
          <CardTitle>{translate('dangerZoneTitle')}</CardTitle>
          <CardDescription>{translate('dangerZoneDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountSection email={profile.email} />
        </CardContent>
      </Card>
    </div>
  );
};

export default SettingsPage;
